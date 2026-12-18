-- Sổ đóng góp (tiền, công sức, hiện vật) + Vinh danh thành tích (18/12/2026)
-- Chạy được nhiều lần. Cài mới từ đầu thì đã gộp ở cuối schema.sql.
-- Phân quyền giống phần còn lại của app: Thành viên chỉ ĐỌC, chỉ Admin ghi.
-- App chỉ GHI SỔ, không nhận tiền hộ: thủ quỹ chuyển khoản ngoài rồi nhập vào đây.

-- 1. Đợt vận động (vd: tu sửa nhà thờ họ, quỹ khuyến học 2027, giỗ tổ)
create table if not exists public.dong_gop_dot (
  id uuid primary key default gen_random_uuid(),
  ten text not null,
  mo_ta text not null default '',
  muc_tieu_tien numeric not null default 0 check (muc_tieu_tien >= 0),
  muc_tieu_ngay_cong numeric not null default 0 check (muc_tieu_ngay_cong >= 0),
  bat_dau date,
  ket_thuc date,
  trang_thai text not null default 'dang_mo' check (trang_thai in ('dang_mo', 'da_dong')),
  created_at timestamptz not null default now()
);

-- 2. Từng lượt đóng góp. member_id KHÔNG khóa ngoại tới members để việc
--    nhập lại/xóa người không làm mất sổ; ten_nguoi lưu sẵn tên lúc ghi.
create table if not exists public.dong_gop (
  id uuid primary key default gen_random_uuid(),
  dot_id uuid references public.dong_gop_dot(id) on delete set null,
  member_id text not null default '',
  ten_nguoi text not null default '',
  loai text not null check (loai in ('tien', 'cong_suc', 'hien_vat')),
  so_tien numeric not null default 0 check (so_tien >= 0),
  so_ngay_cong numeric not null default 0 check (so_ngay_cong >= 0),
  mo_ta text not null default '',
  ngay date not null default current_date,
  ghi_chu text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists dong_gop_dot_idx on public.dong_gop (dot_id, ngay);
create index if not exists dong_gop_member_idx on public.dong_gop (member_id);

-- 3. Vinh danh thành tích
create table if not exists public.vinh_danh (
  id uuid primary key default gen_random_uuid(),
  member_id text not null default '',
  ten_nguoi text not null default '',
  tieu_de text not null,
  loai text not null default 'khac' check (loai in ('hoc_tap', 'su_nghiep', 'cong_hien', 'khac')),
  nam integer check (nam is null or (nam >= 1000 and nam <= 3000)),
  mo_ta text not null default '',
  hien_thi boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists vinh_danh_member_idx on public.vinh_danh (member_id);

-- 4. RLS: anon không đọc/ghi gì; Thành viên đọc; chỉ Admin ghi.
revoke all on public.dong_gop_dot, public.dong_gop, public.vinh_danh from anon, public;
grant select, insert, update, delete on public.dong_gop_dot, public.dong_gop, public.vinh_danh to authenticated;

alter table public.dong_gop_dot enable row level security;
alter table public.dong_gop enable row level security;
alter table public.vinh_danh enable row level security;

drop policy if exists dgd_read on public.dong_gop_dot;
drop policy if exists dgd_admin on public.dong_gop_dot;
create policy dgd_read on public.dong_gop_dot for select to authenticated
  using (public.current_role_name() in ('admin', 'member'));
create policy dgd_admin on public.dong_gop_dot for all to authenticated
  using (public.current_role_name() = 'admin')
  with check (public.current_role_name() = 'admin');

drop policy if exists dg_read on public.dong_gop;
drop policy if exists dg_admin on public.dong_gop;
create policy dg_read on public.dong_gop for select to authenticated
  using (public.current_role_name() in ('admin', 'member'));
create policy dg_admin on public.dong_gop for all to authenticated
  using (public.current_role_name() = 'admin')
  with check (public.current_role_name() = 'admin');

drop policy if exists vd_read on public.vinh_danh;
drop policy if exists vd_admin on public.vinh_danh;
create policy vd_read on public.vinh_danh for select to authenticated
  using (public.current_role_name() in ('admin', 'member'));
create policy vd_admin on public.vinh_danh for all to authenticated
  using (public.current_role_name() = 'admin')
  with check (public.current_role_name() = 'admin');

-- Kiểm tra nhanh sau khi chạy (phải ra 3 dòng, rowsecurity = true):
-- select tablename, rowsecurity from pg_tables
--  where schemaname = 'public' and tablename in ('dong_gop_dot','dong_gop','vinh_danh');
