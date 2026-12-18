// Logic thuần cho Sổ đóng góp + Vinh danh (không phụ thuộc React/Supabase để test được).
import type {
  DongGop,
  DongGopDot,
  DongGopLoai,
  VinhDanh,
  VinhDanhLoai,
} from '../types/genealogy';
import { boDau } from './lineage';

export const LOAI_DONG_GOP_LABEL: Record<DongGopLoai, string> = {
  tien: 'Tiền',
  cong_suc: 'Công sức',
  hien_vat: 'Hiện vật',
};

export const LOAI_VINH_DANH_LABEL: Record<VinhDanhLoai, string> = {
  hoc_tap: 'Học tập',
  su_nghiep: 'Sự nghiệp',
  cong_hien: 'Cống hiến cho dòng họ',
  khac: 'Khác',
};

export const LOAI_VINH_DANH_ORDER: VinhDanhLoai[] = ['cong_hien', 'hoc_tap', 'su_nghiep', 'khac'];

/** Supabase trả numeric dạng số hoặc chuỗi tùy cấu hình: ép về số, lỗi = 0. */
export function toNumber(v: unknown): number {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
}

/** 1500000 -> "1.500.000 đ" (tự ghép dấu chấm, không phụ thuộc ICU của máy). */
export function formatVnd(n: number): string {
  const v = Math.round(toNumber(n));
  const sign = v < 0 ? '-' : '';
  const s = String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}${s} đ`;
}

/** Số ngày công: bỏ ",0" thừa, tối đa 1 chữ số thập phân. 2.5 -> "2,5". */
export function formatNgayCong(n: number): string {
  const v = Math.round(toNumber(n) * 10) / 10;
  return String(v).replace('.', ',');
}

/**
 * Đọc số tiền người dùng gõ. Chấp nhận "500000", "500.000", "500k",
 * "2tr", "1,5tr", "1.5 triệu". Trả null nếu không hiểu hoặc âm.
 */
export function parseAmount(input: string): number | null {
  const s = String(input ?? '').trim().toLowerCase();
  if (!s) return null;
  const m = s.match(/^([\d.,\s]+?)\s*(k|nghìn|ngàn|tr|triệu|m)?$/u);
  if (!m) return null;
  const num = m[1].replace(/\s/g, '');
  const unit = m[2];
  if (!/\d/.test(num)) return null;
  if (!unit) {
    // Không có đơn vị: dấu chấm/phẩy chỉ là ngăn cách hàng nghìn.
    const digits = num.replace(/[.,]/g, '');
    return /^\d+$/.test(digits) ? Number(digits) : null;
  }
  const mult = unit === 'k' || unit === 'nghìn' || unit === 'ngàn' ? 1_000 : 1_000_000;
  const dec = num.replace(',', '.');
  if ((dec.match(/\./g) ?? []).length > 1) return null;
  const x = Number(dec);
  return Number.isFinite(x) && x >= 0 ? Math.round(x * mult) : null;
}

/** Khóa nhận diện một người: ưu tiên id trong gia phả, không có thì theo tên không dấu. */
export function contributorKey(c: Pick<DongGop, 'member_id' | 'ten_nguoi'>): string {
  const id = (c.member_id || '').trim();
  if (id) return `id:${id}`;
  return `ten:${boDau((c.ten_nguoi || '').trim()).replace(/\s+/g, ' ')}`;
}

export interface DotStats {
  tongTien: number;
  tongNgayCong: number;
  soHienVat: number;
  soLuot: number;
  soNguoi: number;
  /** null nếu chưa đặt mục tiêu. Có thể > 100 khi vượt mục tiêu. */
  phanTramTien: number | null;
  phanTramCong: number | null;
}

function pct(done: number, goal: number): number | null {
  if (!(goal > 0)) return null;
  return Math.round((done / goal) * 100);
}

export function dotStats(dot: Pick<DongGopDot, 'muc_tieu_tien' | 'muc_tieu_ngay_cong'>, items: DongGop[]): DotStats {
  let tongTien = 0;
  let tongNgayCong = 0;
  let soHienVat = 0;
  const people = new Set<string>();
  for (const c of items) {
    if (c.loai === 'tien') tongTien += toNumber(c.so_tien);
    else if (c.loai === 'cong_suc') tongNgayCong += toNumber(c.so_ngay_cong);
    else soHienVat += 1;
    people.add(contributorKey(c));
  }
  return {
    tongTien,
    tongNgayCong: Math.round(tongNgayCong * 10) / 10,
    soHienVat,
    soLuot: items.length,
    soNguoi: people.size,
    phanTramTien: pct(tongTien, toNumber(dot.muc_tieu_tien)),
    phanTramCong: pct(tongNgayCong, toNumber(dot.muc_tieu_ngay_cong)),
  };
}

/** Lượt đóng góp thuộc một đợt; dotId null = các lượt không gắn đợt nào. */
export function itemsOfDot(items: DongGop[], dotId: string | null): DongGop[] {
  return items.filter((c) => (c.dot_id ?? null) === dotId);
}

export interface Contributor {
  key: string;
  member_id: string;
  ten: string;
  tongTien: number;
  tongNgayCong: number;
  soHienVat: number;
  soLuot: number;
}

/** Bảng ghi công theo từng người: nhiều tiền trước, rồi nhiều công, rồi theo tên. */
export function rankContributors(items: DongGop[]): Contributor[] {
  const map = new Map<string, Contributor>();
  for (const c of items) {
    const key = contributorKey(c);
    let row = map.get(key);
    if (!row) {
      row = { key, member_id: c.member_id || '', ten: c.ten_nguoi, tongTien: 0, tongNgayCong: 0, soHienVat: 0, soLuot: 0 };
      map.set(key, row);
    }
    if (!row.ten && c.ten_nguoi) row.ten = c.ten_nguoi;
    row.soLuot += 1;
    if (c.loai === 'tien') row.tongTien += toNumber(c.so_tien);
    else if (c.loai === 'cong_suc') row.tongNgayCong += toNumber(c.so_ngay_cong);
    else row.soHienVat += 1;
  }
  const rows = [...map.values()];
  for (const r of rows) r.tongNgayCong = Math.round(r.tongNgayCong * 10) / 10;
  return rows.sort(
    (a, b) =>
      b.tongTien - a.tongTien ||
      b.tongNgayCong - a.tongNgayCong ||
      a.ten.localeCompare(b.ten, 'vi'),
  );
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
function isRealDate(s: string): boolean {
  if (!DATE_RE.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export function validateDot(d: Pick<DongGopDot, 'ten' | 'muc_tieu_tien' | 'muc_tieu_ngay_cong' | 'bat_dau' | 'ket_thuc'>): string | null {
  if (!d.ten.trim()) return 'Nhập tên đợt vận động.';
  if (toNumber(d.muc_tieu_tien) < 0 || toNumber(d.muc_tieu_ngay_cong) < 0) return 'Mục tiêu không được âm.';
  if (d.bat_dau && !isRealDate(d.bat_dau)) return 'Ngày bắt đầu không hợp lệ.';
  if (d.ket_thuc && !isRealDate(d.ket_thuc)) return 'Ngày kết thúc không hợp lệ.';
  if (d.bat_dau && d.ket_thuc && d.ket_thuc < d.bat_dau) return 'Ngày kết thúc phải sau ngày bắt đầu.';
  return null;
}

export function validateContribution(
  c: Pick<DongGop, 'member_id' | 'ten_nguoi' | 'loai' | 'so_tien' | 'so_ngay_cong' | 'mo_ta' | 'ngay'>,
): string | null {
  if (!c.member_id.trim() && !c.ten_nguoi.trim()) return 'Chọn người trong gia phả hoặc nhập tên người đóng góp.';
  if (!isRealDate(c.ngay)) return 'Ngày không hợp lệ.';
  if (c.loai === 'tien' && !(toNumber(c.so_tien) > 0)) return 'Số tiền phải lớn hơn 0.';
  if (c.loai === 'cong_suc' && !(toNumber(c.so_ngay_cong) > 0)) return 'Số ngày công phải lớn hơn 0.';
  if (c.loai === 'hien_vat' && !c.mo_ta.trim()) return 'Mô tả hiện vật đã đóng góp (vd: 2 cây gỗ lim).';
  return null;
}

export function validateVinhDanh(
  v: Pick<VinhDanh, 'member_id' | 'ten_nguoi' | 'tieu_de' | 'nam'>,
  namHienTai: number = new Date().getFullYear(),
): string | null {
  if (!v.member_id.trim() && !v.ten_nguoi.trim()) return 'Chọn người trong gia phả hoặc nhập tên người được vinh danh.';
  if (!v.tieu_de.trim()) return 'Nhập nội dung vinh danh (vd: Thủ khoa đại học 2026).';
  if (v.nam !== null && (!Number.isInteger(v.nam) || v.nam < 1000 || v.nam > namHienTai + 1)) return 'Năm không hợp lệ.';
  return null;
}

/** Năm mới trước (không năm xuống cuối), cùng năm thì theo tên. */
export function sortVinhDanh(list: VinhDanh[]): VinhDanh[] {
  return [...list].sort((a, b) => {
    const ya = a.nam ?? -Infinity;
    const yb = b.nam ?? -Infinity;
    if (ya !== yb) return yb - ya;
    return a.ten_nguoi.localeCompare(b.ten_nguoi, 'vi');
  });
}

/** Thành viên chỉ thấy mục Admin để chế độ hiển thị; Admin thấy hết. */
export function visibleVinhDanh(list: VinhDanh[], isAdmin: boolean): VinhDanh[] {
  return sortVinhDanh(isAdmin ? list : list.filter((v) => v.hien_thi));
}

export function groupVinhDanh(list: VinhDanh[]): { loai: VinhDanhLoai; items: VinhDanh[] }[] {
  return LOAI_VINH_DANH_ORDER.map((loai) => ({ loai, items: list.filter((v) => v.loai === loai) })).filter(
    (g) => g.items.length > 0,
  );
}

/** Tổng quan toàn dòng họ cho đầu trang sổ. */
export function overallStats(items: DongGop[]): DotStats {
  return dotStats({ muc_tieu_tien: 0, muc_tieu_ngay_cong: 0 }, items);
}
