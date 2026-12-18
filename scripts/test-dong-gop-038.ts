/**
 * Test logic thuần Sổ đóng góp + Vinh danh (migration 2026-12-18-dong-gop.sql).
 * Chạy: npm test (hoặc đóng gói bằng esbuild như các test .ts khác).
 */
import fs from 'node:fs';
import path from 'node:path';
import type { DongGop, DongGopDot, VinhDanh } from '../src/types/genealogy';
import {
  contributorKey,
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
} from '../src/utils/dongGop';

let passed = 0;
let failed = 0;
function check(name: string, cond: boolean, detail = '') {
  if (cond) {
    passed += 1;
    console.log(`  ✓ ${name}`);
  } else {
    failed += 1;
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

function dg(p: Partial<DongGop> & { id: string }): DongGop {
  return {
    dot_id: null, member_id: '', ten_nguoi: '', loai: 'tien', so_tien: 0, so_ngay_cong: 0,
    mo_ta: '', ngay: '2026-12-01', ghi_chu: '', ...p,
  };
}
function vd(p: Partial<VinhDanh> & { id: string }): VinhDanh {
  return { member_id: '', ten_nguoi: 'A', tieu_de: 'x', loai: 'khac', nam: null, mo_ta: '', hien_thi: true, ...p };
}

console.log('formatVnd / formatNgayCong');
check('1500000 -> 1.500.000 đ', formatVnd(1500000) === '1.500.000 đ', formatVnd(1500000));
check('0 -> 0 đ', formatVnd(0) === '0 đ');
check('999 không có dấu chấm', formatVnd(999) === '999 đ');
check('NaN không vỡ, ra 0 đ', formatVnd(Number.NaN) === '0 đ');
check('2.5 ngày -> "2,5"', formatNgayCong(2.5) === '2,5');
check('3 ngày -> "3"', formatNgayCong(3) === '3');

console.log('parseAmount');
const cases: [string, number | null][] = [
  ['500000', 500000], ['500.000', 500000], ['1,500,000', 1500000], ['500k', 500000],
  ['2tr', 2000000], ['1,5tr', 1500000], ['1.5 triệu', 1500000], ['  200 nghìn ', 200000],
  ['', null], ['abc', null], ['-5', null], ['1.2.3tr', null], ['k', null], ['5 đồng', null],
];
for (const [inp, want] of cases) {
  const got = parseAmount(inp);
  check(`parseAmount(${JSON.stringify(inp)}) = ${want}`, got === want, `got ${got}`);
}

console.log('contributorKey: cùng người dù gõ khác dấu/hoa thường');
check('cùng member_id -> cùng khóa', contributorKey({ member_id: 'm1', ten_nguoi: 'A' }) === contributorKey({ member_id: 'm1', ten_nguoi: 'B' }));
check(
  'không có id: "Nguyễn Văn A" = "nguyen  van a"',
  contributorKey({ member_id: '', ten_nguoi: 'Nguyễn Văn A' }) === contributorKey({ member_id: '', ten_nguoi: 'nguyen  van a ' }),
);
check('id khác tên giống -> khác khóa', contributorKey({ member_id: 'm1', ten_nguoi: 'A' }) !== contributorKey({ member_id: '', ten_nguoi: 'A' }));

console.log('dotStats / rankContributors');
const dot: DongGopDot = {
  id: 'd1', ten: 'Tu sửa nhà thờ', mo_ta: '', muc_tieu_tien: 10_000_000, muc_tieu_ngay_cong: 10,
  bat_dau: null, ket_thuc: null, trang_thai: 'dang_mo',
};
const items: DongGop[] = [
  dg({ id: '1', dot_id: 'd1', member_id: 'm1', ten_nguoi: 'Nguyễn Văn A', so_tien: 3_000_000 }),
  dg({ id: '2', dot_id: 'd1', member_id: 'm1', ten_nguoi: 'Nguyễn Văn A', loai: 'cong_suc', so_ngay_cong: 2.5 }),
  dg({ id: '3', dot_id: 'd1', ten_nguoi: 'Trần B', so_tien: 5_000_000 }),
  dg({ id: '4', dot_id: 'd1', ten_nguoi: 'trần b', loai: 'hien_vat', mo_ta: '2 cây gỗ lim' }),
  dg({ id: '5', dot_id: null, ten_nguoi: 'Lê C', so_tien: 100_000 }),
];
const st = dotStats(dot, itemsOfDot(items, 'd1'));
check('tổng tiền đợt = 8.000.000', st.tongTien === 8_000_000, String(st.tongTien));
check('tổng ngày công = 2,5', st.tongNgayCong === 2.5);
check('1 hiện vật', st.soHienVat === 1);
check('2 người (A và Trần B, gộp "trần b")', st.soNguoi === 2, String(st.soNguoi));
check('80% mục tiêu tiền', st.phanTramTien === 80, String(st.phanTramTien));
check('25% mục tiêu công', st.phanTramCong === 25, String(st.phanTramCong));
check('không đặt mục tiêu -> null', dotStats({ muc_tieu_tien: 0, muc_tieu_ngay_cong: 0 }, items).phanTramTien === null);
check('vượt mục tiêu -> trên 100%', dotStats({ muc_tieu_tien: 1_000_000, muc_tieu_ngay_cong: 0 }, items).phanTramTien! > 100);
check('itemsOfDot(null) chỉ lấy lượt không gắn đợt', itemsOfDot(items, null).length === 1);
check('tổng toàn bộ gồm cả lượt không gắn đợt', overallStats(items).tongTien === 8_100_000);

const rank = rankContributors(items);
check('xếp: Trần B (5tr) trước A (3tr)', rank[0].ten === 'Trần B' && rank[1].ten === 'Nguyễn Văn A', rank.map((r) => r.ten).join(','));
check('Trần B gộp tiền + hiện vật vào 1 dòng', rank[0].soHienVat === 1 && rank[0].soLuot === 2);
check('A có 2 lượt, 2,5 ngày công', rank[1].soLuot === 2 && rank[1].tongNgayCong === 2.5);
check('không làm đổi dữ liệu đầu vào', items.length === 5 && items[0].so_tien === 3_000_000);

console.log('numeric từ Supabase có thể là chuỗi');
const strRow = dg({ id: 's', ten_nguoi: 'X', so_tien: '250000' as unknown as number });
check('chuỗi "250000" vẫn cộng đúng', overallStats([strRow, strRow]).tongTien === 500_000);

console.log('validate');
const okItem = { member_id: '', ten_nguoi: 'A', loai: 'tien' as const, so_tien: 1, so_ngay_cong: 0, mo_ta: '', ngay: '2026-12-18' };
check('hợp lệ -> null', validateContribution(okItem) === null);
check('thiếu người', validateContribution({ ...okItem, ten_nguoi: '' }) !== null);
check('tiền 0', validateContribution({ ...okItem, so_tien: 0 }) !== null);
check('ngày công 0', validateContribution({ ...okItem, loai: 'cong_suc' }) !== null);
check('hiện vật thiếu mô tả', validateContribution({ ...okItem, loai: 'hien_vat' }) !== null);
check('ngày 2026-02-30 không có thật', validateContribution({ ...okItem, ngay: '2026-02-30' }) !== null);
check('ngày sai định dạng', validateContribution({ ...okItem, ngay: '18/12/2026' }) !== null);
const okDot = { ten: 'X', muc_tieu_tien: 0, muc_tieu_ngay_cong: 0, bat_dau: null, ket_thuc: null };
check('đợt hợp lệ', validateDot(okDot) === null);
check('đợt thiếu tên', validateDot({ ...okDot, ten: '  ' }) !== null);
check('kết thúc trước bắt đầu', validateDot({ ...okDot, bat_dau: '2026-12-10', ket_thuc: '2026-12-01' }) !== null);
check('mục tiêu âm', validateDot({ ...okDot, muc_tieu_tien: -1 }) !== null);
const okVd = { member_id: '', ten_nguoi: 'A', tieu_de: 'Thủ khoa', nam: 2026 };
check('vinh danh hợp lệ', validateVinhDanh(okVd, 2026) === null);
check('vinh danh thiếu nội dung', validateVinhDanh({ ...okVd, tieu_de: '' }, 2026) !== null);
check('vinh danh năm tương lai xa', validateVinhDanh({ ...okVd, nam: 2040 }, 2026) !== null);
check('vinh danh không năm vẫn được', validateVinhDanh({ ...okVd, nam: null }, 2026) === null);

console.log('vinh danh: sắp xếp, ẩn/hiện, nhóm');
const honors = [
  vd({ id: 'a', ten_nguoi: 'B', nam: 2020, loai: 'hoc_tap' }),
  vd({ id: 'b', ten_nguoi: 'A', nam: 2024, loai: 'cong_hien' }),
  vd({ id: 'c', ten_nguoi: 'C', nam: null, loai: 'cong_hien', hien_thi: false }),
];
check('Admin thấy cả mục ẩn', visibleVinhDanh(honors, true).length === 3);
check('Thành viên không thấy mục ẩn', visibleVinhDanh(honors, false).length === 2);
check('năm mới trước, không năm cuối', visibleVinhDanh(honors, true).map((v) => v.id).join('') === 'bac');
const groups = groupVinhDanh(visibleVinhDanh(honors, true));
check('nhóm: cống hiến đứng trước học tập', groups[0].loai === 'cong_hien' && groups[1].loai === 'hoc_tap');
check('không tạo nhóm rỗng', groups.length === 2);

console.log('SQL migration: RLS đúng mô hình (Thành viên chỉ đọc, Admin ghi)');
const sql = fs.readFileSync(path.join(process.cwd(), 'supabase', 'migrations', '0004_dong_gop.sql'), 'utf8');
for (const t of ['dong_gop_dot', 'dong_gop', 'vinh_danh']) {
  check(`bảng ${t} bật RLS`, sql.includes(`alter table public.${t} enable row level security`));
}
check('thu hồi quyền anon', /revoke all on public\.dong_gop_dot, public\.dong_gop, public\.vinh_danh from anon, public/.test(sql));
check('không có policy cho anon', !/to anon/.test(sql.replace(/revoke[^;]*;/g, '')));
check('chỉ có 3 policy đọc cho admin+member', (sql.match(/for select to authenticated\s+using \(public\.current_role_name\(\) in \('admin', 'member'\)\)/g) ?? []).length === 3);
check('3 policy ghi chỉ admin', (sql.match(/for all to authenticated\s+using \(public\.current_role_name\(\) = 'admin'\)\s+with check \(public\.current_role_name\(\) = 'admin'\)/g) ?? []).length === 3);
const schema = fs.readFileSync(path.join(process.cwd(), 'supabase', 'schema.sql'), 'utf8');
check('schema.sql (cài mới) đã gộp đủ 3 bảng', ['dong_gop_dot', 'dong_gop', 'vinh_danh'].every((t) => schema.includes(`create table if not exists public.${t}`)));

console.log(`\nKết quả: ${passed} đạt, ${failed} hỏng`);
if (failed > 0) process.exit(1);
