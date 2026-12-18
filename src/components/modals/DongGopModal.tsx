// Sổ đóng góp (tiền, công sức, hiện vật) + Vinh danh thành tích.
// Thành viên chỉ XEM; Admin ghi sổ. App không nhận tiền hộ: thủ quỹ chuyển khoản
// ngoài rồi nhập vào đây.
import { useMemo, useState } from 'react';
import { Award, HandCoins, Loader2, Trash2, X } from 'lucide-react';
import { useDongGop } from '../../hooks/useDongGop';
import type { DongGop, DongGopDot, DongGopLoai, Member, UserRole, VinhDanh, VinhDanhLoai } from '../../types/genealogy';
import {
  LOAI_DONG_GOP_LABEL,
  LOAI_VINH_DANH_LABEL,
  dotStats,
  formatNgayCong,
  formatVnd,
  groupVinhDanh,
  itemsOfDot,
  overallStats,
  parseAmount,
  rankContributors,
  validateContribution,
  validateDot,
  validateVinhDanh,
  visibleVinhDanh,
} from '../../utils/dongGop';
import { buildPersonIndex, tenDep } from '../../utils/lineage';
import { PersonPicker } from '../common/PersonPicker';
import type { PersonIndex } from '../../utils/lineage';

interface Props {
  open: boolean;
  onClose: () => void;
  role: UserRole;
  members: Member[];
  showToast: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

type Tab = 'dot' | 'so' | 'vinhdanh';
const today = () => new Date().toISOString().slice(0, 10);
const inputCls = 'w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-sm bg-white';
const btnCls =
  'px-3 py-1.5 rounded-lg bg-red-800 hover:bg-red-900 text-white text-sm font-semibold disabled:opacity-50 cursor-pointer';
const ghostCls = 'px-2 py-1 rounded-lg text-xs font-semibold border border-stone-300 hover:bg-stone-100 cursor-pointer';

function ProgressBar({ label, value, text }: { label: string; value: number | null; text: string }) {
  if (value === null) return null;
  return (
    <div className="mt-1.5">
      <div className="flex justify-between text-xs text-stone-700">
        <span>{label}</span>
        <span className="font-semibold">
          {text} ({value}%)
        </span>
      </div>
      <div className="h-2 rounded-full bg-stone-200 overflow-hidden" role="progressbar" aria-valuenow={Math.min(value, 100)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
        <div className="h-full bg-emerald-600" style={{ width: `${Math.min(value, 100)}%` }} />
      </div>
    </div>
  );
}

function DeleteButton({ onConfirm, disabled }: { onConfirm: () => void; disabled?: boolean }) {
  const [armed, setArmed] = useState(false);
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => (armed ? onConfirm() : setArmed(true))}
      onBlur={() => setArmed(false)}
      className={`${ghostCls} inline-flex items-center gap-1 ${armed ? 'text-red-800 border-red-400 bg-red-50' : 'text-stone-600'}`}
      title="Xóa"
    >
      <Trash2 className="w-3.5 h-3.5" />
      {armed ? 'Bấm lần nữa để xóa' : ''}
    </button>
  );
}

function PersonField({
  index, member, setMember, ten, setTen, title,
}: {
  index: PersonIndex;
  member: string;
  setMember: (v: string) => void;
  ten: string;
  setTen: (v: string) => void;
  title: string;
}) {
  return (
    <div className="space-y-1.5">
      <PersonPicker index={index} value={member} onChange={setMember} title={title} placeholder="Chọn người trong gia phả" allowClear />
      {!member && (
        <input className={inputCls} value={ten} onChange={(e) => setTen(e.target.value)} placeholder="…hoặc gõ tên (người chưa có trong gia phả)" />
      )}
    </div>
  );
}

function TabBtn({ id, tab, setTab, children }: { id: Tab; tab: Tab; setTab: (t: Tab) => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={() => setTab(id)}
      className={`px-3 py-1.5 rounded-lg text-sm font-semibold cursor-pointer ${tab === id ? 'bg-red-800 text-white' : 'bg-stone-100 text-stone-700 hover:bg-stone-200'}`}
    >
      {children}
    </button>
  );
}

export function DongGopModal({ open, onClose, role, members, showToast }: Props) {
  const dg = useDongGop(open, role, showToast);
  const isAdmin = role === 'admin';
  const [tab, setTab] = useState<Tab>('dot');
  const [filterDot, setFilterDot] = useState<string>('all'); // 'all' | 'none' | id
  const index = useMemo(() => buildPersonIndex(members), [members]);
  const byId = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);

  // --- form đợt ---
  const [dTen, setDTen] = useState('');
  const [dMoTa, setDMoTa] = useState('');
  const [dTien, setDTien] = useState('');
  const [dCong, setDCong] = useState('');
  const [dBd, setDBd] = useState('');
  const [dKt, setDKt] = useState('');
  // --- form đóng góp ---
  const [cMember, setCMember] = useState('');
  const [cTen, setCTen] = useState('');
  const [cLoai, setCLoai] = useState<DongGopLoai>('tien');
  const [cTien, setCTien] = useState('');
  const [cCong, setCCong] = useState('');
  const [cMoTa, setCMoTa] = useState('');
  const [cNgay, setCNgay] = useState(today());
  const [cDot, setCDot] = useState('');
  const [cGhiChu, setCGhiChu] = useState('');
  // --- form vinh danh ---
  const [vMember, setVMember] = useState('');
  const [vTen, setVTen] = useState('');
  const [vTieuDe, setVTieuDe] = useState('');
  const [vLoai, setVLoai] = useState<VinhDanhLoai>('cong_hien');
  const [vNam, setVNam] = useState('');
  const [vMoTa, setVMoTa] = useState('');
  const [vHienThi, setVHienThi] = useState(true);

  const shownItems = useMemo(
    () => (filterDot === 'all' ? dg.items : itemsOfDot(dg.items, filterDot === 'none' ? null : filterDot)),
    [dg.items, filterDot],
  );
  const ranking = useMemo(() => rankContributors(shownItems), [shownItems]);
  const total = useMemo(() => overallStats(shownItems), [shownItems]);
  const dotName = (id: string | null) => dg.dots.find((d) => d.id === id)?.ten ?? '—';
  const honors = useMemo(() => visibleVinhDanh(dg.honors, isAdmin), [dg.honors, isAdmin]);
  const honorGroups = useMemo(() => groupVinhDanh(honors), [honors]);

  if (!open) return null;

  const nameOf = (memberId: string, fallback: string) => {
    const m = memberId ? byId.get(memberId) : undefined;
    return m ? tenDep(m) : fallback || '(không rõ)';
  };

  const submitDot = async () => {
    const tien = dTien.trim() ? parseAmount(dTien) : 0;
    if (tien === null) return showToast('Mục tiêu tiền không hiểu được (ví dụ: 50tr, 500k, 1.500.000).', 'error');
    const cong = dCong.trim() ? Number(dCong.replace(',', '.')) : 0;
    const row = {
      ten: dTen.trim(),
      mo_ta: dMoTa.trim(),
      muc_tieu_tien: tien,
      muc_tieu_ngay_cong: Number.isFinite(cong) ? cong : -1,
      bat_dau: dBd || null,
      ket_thuc: dKt || null,
      trang_thai: 'dang_mo' as const,
    };
    const err = validateDot(row);
    if (err) return showToast(err, 'error');
    if (await dg.addDot(row)) {
      setDTen(''); setDMoTa(''); setDTien(''); setDCong(''); setDBd(''); setDKt('');
    }
  };

  const submitItem = async () => {
    const tien = cLoai === 'tien' ? parseAmount(cTien) : 0;
    if (cLoai === 'tien' && tien === null) return showToast('Số tiền không hiểu được (ví dụ: 500k, 2tr, 1.500.000).', 'error');
    const cong = cLoai === 'cong_suc' ? Number(cCong.replace(',', '.')) : 0;
    const row: Omit<DongGop, 'id' | 'created_at'> = {
      dot_id: cDot || null,
      member_id: cMember,
      ten_nguoi: nameOf(cMember, cTen.trim()) === '(không rõ)' ? '' : nameOf(cMember, cTen.trim()),
      loai: cLoai,
      so_tien: tien ?? 0,
      so_ngay_cong: Number.isFinite(cong) ? cong : 0,
      mo_ta: cMoTa.trim(),
      ngay: cNgay,
      ghi_chu: cGhiChu.trim(),
    };
    const err = validateContribution(row);
    if (err) return showToast(err, 'error');
    if (await dg.addItem(row)) {
      setCMember(''); setCTen(''); setCTien(''); setCCong(''); setCMoTa(''); setCGhiChu('');
    }
  };

  const submitHonor = async () => {
    const nam = vNam.trim() ? Number(vNam) : null;
    const row: Omit<VinhDanh, 'id' | 'created_at'> = {
      member_id: vMember,
      ten_nguoi: nameOf(vMember, vTen.trim()) === '(không rõ)' ? '' : nameOf(vMember, vTen.trim()),
      tieu_de: vTieuDe.trim(),
      loai: vLoai,
      nam,
      mo_ta: vMoTa.trim(),
      hien_thi: vHienThi,
    };
    const err = validateVinhDanh(row);
    if (err) return showToast(err, 'error');
    if (await dg.addHonor(row)) {
      setVMember(''); setVTen(''); setVTieuDe(''); setVNam(''); setVMoTa(''); setVHienThi(true);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-3 border-b border-stone-200 sticky top-0 bg-white rounded-t-2xl z-10">
          <h2 className="flex items-center gap-2 font-bold text-lg text-red-900">
            <HandCoins className="w-5 h-5" /> Đóng góp &amp; Vinh danh
          </h2>
          <button type="button" className="p-1.5 rounded-lg hover:bg-stone-100 text-stone-600 cursor-pointer" onClick={onClose} aria-label="Đóng">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex flex-wrap gap-2">
            <TabBtn id="dot" tab={tab} setTab={setTab}>Đợt vận động</TabBtn>
            <TabBtn id="so" tab={tab} setTab={setTab}>Sổ đóng góp</TabBtn>
            <TabBtn id="vinhdanh" tab={tab} setTab={setTab}>Vinh danh</TabBtn>
            {dg.loading && <Loader2 className="w-4 h-4 animate-spin text-stone-500 self-center" />}
          </div>

          {dg.missingTable && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              Chưa có bảng dữ liệu. Admin mở Supabase → SQL Editor, dán nội dung file{' '}
              <code className="font-mono">supabase/2026-12-18-dong-gop.sql</code> rồi chạy, sau đó mở lại khung này.
            </div>
          )}
          {dg.error && <div className="rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-800">Lỗi tải dữ liệu: {dg.error}</div>}
          {!isAdmin && !dg.missingTable && (
            <p className="text-xs text-stone-500">Bạn đang xem ở quyền Thành viên. Chỉ Admin ghi sổ và chỉnh sửa.</p>
          )}

          {/* ---------- ĐỢT VẬN ĐỘNG ---------- */}
          {tab === 'dot' && !dg.missingTable && (
            <div className="space-y-3">
              {dg.dots.length === 0 && <p className="text-sm text-stone-500">Chưa có đợt vận động nào.</p>}
              {dg.dots.map((d: DongGopDot) => {
                const st = dotStats(d, itemsOfDot(dg.items, d.id));
                return (
                  <div key={d.id} className="rounded-xl border border-stone-200 p-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-stone-900">
                          {d.ten}{' '}
                          <span className={`text-xs font-semibold px-1.5 py-0.5 rounded ${d.trang_thai === 'dang_mo' ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-200 text-stone-700'}`}>
                            {d.trang_thai === 'dang_mo' ? 'Đang mở' : 'Đã đóng'}
                          </span>
                        </div>
                        {d.mo_ta && <div className="text-sm text-stone-600">{d.mo_ta}</div>}
                        {(d.bat_dau || d.ket_thuc) && (
                          <div className="text-xs text-stone-500">{d.bat_dau || '…'} → {d.ket_thuc || '…'}</div>
                        )}
                      </div>
                      {isAdmin && (
                        <div className="flex gap-1.5">
                          <button type="button" disabled={dg.busy} className={ghostCls}
                            onClick={() => dg.updateDot(d.id, { trang_thai: d.trang_thai === 'dang_mo' ? 'da_dong' : 'dang_mo' })}>
                            {d.trang_thai === 'dang_mo' ? 'Đóng đợt' : 'Mở lại'}
                          </button>
                          <DeleteButton disabled={dg.busy} onConfirm={() => dg.deleteDot(d.id)} />
                        </div>
                      )}
                    </div>
                    <div className="mt-2 text-sm text-stone-800">
                      <b>{formatVnd(st.tongTien)}</b> · <b>{formatNgayCong(st.tongNgayCong)}</b> ngày công
                      {st.soHienVat > 0 && <> · {st.soHienVat} hiện vật</>} · {st.soNguoi} người, {st.soLuot} lượt
                    </div>
                    <ProgressBar label="Tiền" value={st.phanTramTien} text={`${formatVnd(st.tongTien)} / ${formatVnd(d.muc_tieu_tien)}`} />
                    <ProgressBar label="Công sức" value={st.phanTramCong} text={`${formatNgayCong(st.tongNgayCong)} / ${formatNgayCong(d.muc_tieu_ngay_cong)} ngày`} />
                  </div>
                );
              })}

              {isAdmin && (
                <div className="rounded-xl border border-stone-300 bg-stone-50 p-3 space-y-2">
                  <div className="font-bold text-sm text-stone-900">Thêm đợt vận động</div>
                  <input className={inputCls} value={dTen} onChange={(e) => setDTen(e.target.value)} placeholder="Tên đợt (vd: Tu sửa nhà thờ họ 2027)" />
                  <input className={inputCls} value={dMoTa} onChange={(e) => setDMoTa(e.target.value)} placeholder="Mô tả ngắn (không bắt buộc)" />
                  <div className="grid grid-cols-2 gap-2">
                    <input className={inputCls} value={dTien} onChange={(e) => setDTien(e.target.value)} placeholder="Mục tiêu tiền (vd: 50tr) — để trống nếu không đặt" inputMode="text" />
                    <input className={inputCls} value={dCong} onChange={(e) => setDCong(e.target.value)} placeholder="Mục tiêu ngày công (vd: 30)" inputMode="decimal" />
                    <label className="text-xs text-stone-600">Bắt đầu<input type="date" className={inputCls} value={dBd} onChange={(e) => setDBd(e.target.value)} /></label>
                    <label className="text-xs text-stone-600">Kết thúc<input type="date" className={inputCls} value={dKt} onChange={(e) => setDKt(e.target.value)} /></label>
                  </div>
                  <button type="button" className={btnCls} disabled={dg.busy} onClick={submitDot}>Thêm đợt</button>
                </div>
              )}
            </div>
          )}

          {/* ---------- SỔ ĐÓNG GÓP ---------- */}
          {tab === 'so' && !dg.missingTable && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <label className="text-sm text-stone-700">Xem theo:</label>
                <select className={`${inputCls} max-w-xs`} value={filterDot} onChange={(e) => setFilterDot(e.target.value)}>
                  <option value="all">Tất cả</option>
                  {dg.dots.map((d) => <option key={d.id} value={d.id}>{d.ten}</option>)}
                  <option value="none">Không thuộc đợt nào</option>
                </select>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                <div className="rounded-xl border border-stone-200 bg-stone-50 p-2"><div className="font-extrabold text-stone-900">{formatVnd(total.tongTien)}</div><div className="text-xs text-stone-600">Tổng tiền</div></div>
                <div className="rounded-xl border border-stone-200 bg-stone-50 p-2"><div className="font-extrabold text-stone-900">{formatNgayCong(total.tongNgayCong)}</div><div className="text-xs text-stone-600">Ngày công</div></div>
                <div className="rounded-xl border border-stone-200 bg-stone-50 p-2"><div className="font-extrabold text-stone-900">{total.soHienVat}</div><div className="text-xs text-stone-600">Hiện vật</div></div>
                <div className="rounded-xl border border-stone-200 bg-stone-50 p-2"><div className="font-extrabold text-stone-900">{total.soNguoi}</div><div className="text-xs text-stone-600">Người đóng góp</div></div>
              </div>

              {ranking.length > 0 && (
                <div>
                  <div className="font-bold text-sm text-stone-900 mb-1">Ghi công theo từng người</div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead><tr className="text-left text-xs text-stone-500"><th className="py-1 pr-2">Người</th><th className="pr-2">Tiền</th><th className="pr-2">Ngày công</th><th className="pr-2">Hiện vật</th><th>Lượt</th></tr></thead>
                      <tbody>
                        {ranking.map((r) => (
                          <tr key={r.key} className="border-t border-stone-100">
                            <td className="py-1 pr-2 font-semibold text-stone-900">{nameOf(r.member_id, r.ten)}</td>
                            <td className="pr-2">{r.tongTien ? formatVnd(r.tongTien) : '—'}</td>
                            <td className="pr-2">{r.tongNgayCong ? formatNgayCong(r.tongNgayCong) : '—'}</td>
                            <td className="pr-2">{r.soHienVat || '—'}</td>
                            <td>{r.soLuot}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <div>
                <div className="font-bold text-sm text-stone-900 mb-1">Các lượt đóng góp ({shownItems.length})</div>
                {shownItems.length === 0 && <p className="text-sm text-stone-500">Chưa có lượt đóng góp nào.</p>}
                <ul className="space-y-1.5">
                  {shownItems.map((c) => (
                    <li key={c.id} className="flex items-start justify-between gap-2 rounded-lg border border-stone-200 px-2.5 py-1.5 text-sm">
                      <div>
                        <span className="font-semibold text-stone-900">{nameOf(c.member_id, c.ten_nguoi)}</span>{' '}
                        <span className="text-stone-700">
                          {c.loai === 'tien' && formatVnd(c.so_tien)}
                          {c.loai === 'cong_suc' && `${formatNgayCong(c.so_ngay_cong)} ngày công`}
                          {c.loai === 'hien_vat' && `hiện vật: ${c.mo_ta}`}
                        </span>
                        <div className="text-xs text-stone-500">
                          {LOAI_DONG_GOP_LABEL[c.loai]} · {c.ngay} · {dotName(c.dot_id)}
                          {c.loai !== 'hien_vat' && c.mo_ta ? ` · ${c.mo_ta}` : ''}
                          {c.ghi_chu ? ` · ${c.ghi_chu}` : ''}
                        </div>
                      </div>
                      {isAdmin && <DeleteButton disabled={dg.busy} onConfirm={() => dg.deleteItem(c.id)} />}
                    </li>
                  ))}
                </ul>
              </div>

              {isAdmin && (
                <div className="rounded-xl border border-stone-300 bg-stone-50 p-3 space-y-2">
                  <div className="font-bold text-sm text-stone-900">Ghi một lượt đóng góp</div>
                  <PersonField index={index} member={cMember} setMember={setCMember} ten={cTen} setTen={setCTen} title="Chọn người đóng góp" />
                  <div className="grid grid-cols-2 gap-2">
                    <select className={inputCls} value={cLoai} onChange={(e) => setCLoai(e.target.value as DongGopLoai)}>
                      {(Object.keys(LOAI_DONG_GOP_LABEL) as DongGopLoai[]).map((k) => <option key={k} value={k}>{LOAI_DONG_GOP_LABEL[k]}</option>)}
                    </select>
                    <input type="date" className={inputCls} value={cNgay} onChange={(e) => setCNgay(e.target.value)} />
                    {cLoai === 'tien' && <input className={inputCls} value={cTien} onChange={(e) => setCTien(e.target.value)} placeholder="Số tiền (vd: 500k, 2tr, 1.500.000)" />}
                    {cLoai === 'cong_suc' && <input className={inputCls} value={cCong} onChange={(e) => setCCong(e.target.value)} placeholder="Số ngày công (vd: 2 hoặc 0,5)" inputMode="decimal" />}
                    {cLoai === 'hien_vat' && <input className={inputCls} value={cMoTa} onChange={(e) => setCMoTa(e.target.value)} placeholder="Hiện vật (vd: 2 cây gỗ lim)" />}
                    <select className={inputCls} value={cDot} onChange={(e) => setCDot(e.target.value)}>
                      <option value="">Không thuộc đợt nào</option>
                      {dg.dots.filter((d) => d.trang_thai === 'dang_mo').map((d) => <option key={d.id} value={d.id}>{d.ten}</option>)}
                    </select>
                  </div>
                  {cLoai !== 'hien_vat' && <input className={inputCls} value={cMoTa} onChange={(e) => setCMoTa(e.target.value)} placeholder="Nội dung (vd: làm cỗ giỗ tổ, phát tâm tu sửa)" />}
                  <input className={inputCls} value={cGhiChu} onChange={(e) => setCGhiChu(e.target.value)} placeholder="Ghi chú (vd: chuyển khoản ngày 20/12, người nhận…)" />
                  <button type="button" className={btnCls} disabled={dg.busy} onClick={submitItem}>Ghi sổ</button>
                </div>
              )}
            </div>
          )}

          {/* ---------- VINH DANH ---------- */}
          {tab === 'vinhdanh' && !dg.missingTable && (
            <div className="space-y-3">
              {honorGroups.length === 0 && <p className="text-sm text-stone-500">Chưa có vinh danh nào.</p>}
              {honorGroups.map((g) => (
                <div key={g.loai}>
                  <div className="font-bold text-sm text-red-900 mb-1 flex items-center gap-1.5"><Award className="w-4 h-4" />{LOAI_VINH_DANH_LABEL[g.loai]}</div>
                  <ul className="space-y-1.5">
                    {g.items.map((v) => (
                      <li key={v.id} className={`flex items-start justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-sm ${v.hien_thi ? 'border-amber-200 bg-amber-50/60' : 'border-stone-200 bg-stone-100 opacity-80'}`}>
                        <div>
                          <span className="font-semibold text-stone-900">{nameOf(v.member_id, v.ten_nguoi)}</span>
                          {v.nam ? <span className="text-stone-600"> · {v.nam}</span> : null}
                          <div className="text-stone-800">{v.tieu_de}</div>
                          {v.mo_ta && <div className="text-xs text-stone-600">{v.mo_ta}</div>}
                          {!v.hien_thi && <div className="text-xs text-stone-500">Đang ẩn với Thành viên</div>}
                        </div>
                        {isAdmin && (
                          <div className="flex gap-1.5 shrink-0">
                            <button type="button" disabled={dg.busy} className={ghostCls} onClick={() => dg.updateHonor(v.id, { hien_thi: !v.hien_thi })}>{v.hien_thi ? 'Ẩn' : 'Hiện'}</button>
                            <DeleteButton disabled={dg.busy} onConfirm={() => dg.deleteHonor(v.id)} />
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}

              {isAdmin && (
                <div className="rounded-xl border border-stone-300 bg-stone-50 p-3 space-y-2">
                  <div className="font-bold text-sm text-stone-900">Thêm vinh danh</div>
                  <PersonField index={index} member={vMember} setMember={setVMember} ten={vTen} setTen={setVTen} title="Chọn người được vinh danh" />
                  <input className={inputCls} value={vTieuDe} onChange={(e) => setVTieuDe(e.target.value)} placeholder="Nội dung (vd: Thủ khoa đại học 2026)" />
                  <div className="grid grid-cols-2 gap-2">
                    <select className={inputCls} value={vLoai} onChange={(e) => setVLoai(e.target.value as VinhDanhLoai)}>
                      {(Object.keys(LOAI_VINH_DANH_LABEL) as VinhDanhLoai[]).map((k) => <option key={k} value={k}>{LOAI_VINH_DANH_LABEL[k]}</option>)}
                    </select>
                    <input className={inputCls} value={vNam} onChange={(e) => setVNam(e.target.value)} placeholder="Năm (vd: 2026)" inputMode="numeric" />
                  </div>
                  <input className={inputCls} value={vMoTa} onChange={(e) => setVMoTa(e.target.value)} placeholder="Mô tả thêm (không bắt buộc)" />
                  <label className="flex items-center gap-2 text-sm text-stone-700"><input type="checkbox" checked={vHienThi} onChange={(e) => setVHienThi(e.target.checked)} /> Hiện cho Thành viên xem</label>
                  <button type="button" className={btnCls} disabled={dg.busy} onClick={submitHonor}>Thêm vinh danh</button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
