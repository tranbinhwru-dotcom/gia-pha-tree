// Dữ liệu Sổ đóng góp + Vinh danh. Tách riêng khỏi useGenealogyStore (đã rất dài)
// và chỉ tải khi mở khung, nên không làm chậm lúc vào app.
// Ghi dữ liệu chỉ Admin được (RLS chặn thêm một lớp ở phía Supabase).
import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { DongGop, DongGopDot, UserRole, VinhDanh } from '../types/genealogy';
import { toNumber } from '../utils/dongGop';

type Toast = (message: string, tone?: 'success' | 'error' | 'info') => void;

/** Bảng chưa tạo (chưa chạy migration) -> báo hướng dẫn thay vì lỗi khó hiểu. */
export function isMissingTableError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  const msg = (err.message || '').toLowerCase();
  return (
    err.code === '42P01' ||
    err.code === 'PGRST205' ||
    msg.includes('does not exist') ||
    msg.includes('schema cache')
  );
}

function normDot(r: DongGopDot): DongGopDot {
  return { ...r, muc_tieu_tien: toNumber(r.muc_tieu_tien), muc_tieu_ngay_cong: toNumber(r.muc_tieu_ngay_cong) };
}
function normItem(r: DongGop): DongGop {
  return { ...r, so_tien: toNumber(r.so_tien), so_ngay_cong: toNumber(r.so_ngay_cong) };
}

export function useDongGop(open: boolean, role: UserRole, showToast: Toast) {
  const [dots, setDots] = useState<DongGopDot[]>([]);
  const [items, setItems] = useState<DongGop[]>([]);
  const [honors, setHonors] = useState<VinhDanh[]>([]);
  const [loading, setLoading] = useState(false);
  const [missingTable, setMissingTable] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const canRead = role === 'admin' || role === 'member';
  const isAdmin = role === 'admin';
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const reload = useCallback(async () => {
    if (!supabase || !canRead) return;
    setLoading(true);
    setError('');
    const [d, c, v] = await Promise.all([
      supabase.from('dong_gop_dot').select('*').order('created_at', { ascending: false }).limit(1000),
      supabase.from('dong_gop').select('*').order('ngay', { ascending: false }).limit(20000),
      supabase.from('vinh_danh').select('*').order('created_at', { ascending: false }).limit(5000),
    ]);
    if (!alive.current) return;
    const err = d.error || c.error || v.error;
    if (err) {
      setMissingTable(isMissingTableError(err));
      setError(isMissingTableError(err) ? '' : err.message);
    } else {
      setMissingTable(false);
      setDots(((d.data ?? []) as DongGopDot[]).map(normDot));
      setItems(((c.data ?? []) as DongGop[]).map(normItem));
      setHonors((v.data ?? []) as VinhDanh[]);
    }
    setLoading(false);
  }, [canRead]);

  useEffect(() => {
    if (open) void reload();
  }, [open, reload]);

  /** Chạy một thao tác ghi; thành công thì tải lại sổ. */
  const write = useCallback(
    async (label: string, op: () => PromiseLike<{ error: { message: string } | null }>): Promise<boolean> => {
      if (!supabase || !isAdmin) {
        showToast('Chỉ Admin được ghi sổ.', 'error');
        return false;
      }
      setBusy(true);
      try {
        const { error: e } = await op();
        if (e) {
          showToast(`${label}: ${e.message}`, 'error');
          return false;
        }
        await reload();
        showToast(label);
        return true;
      } finally {
        if (alive.current) setBusy(false);
      }
    },
    [isAdmin, reload, showToast],
  );

  const sb = supabase;
  return {
    dots,
    items,
    honors,
    loading,
    busy,
    error,
    missingTable,
    reload,
    addDot: (d: Omit<DongGopDot, 'id' | 'created_at'>) =>
      write('Đã thêm đợt vận động', () => sb!.from('dong_gop_dot').insert(d)),
    updateDot: (id: string, patch: Partial<DongGopDot>) =>
      write('Đã cập nhật đợt vận động', () => sb!.from('dong_gop_dot').update(patch).eq('id', id)),
    deleteDot: (id: string) =>
      write('Đã xóa đợt (các lượt đóng góp được giữ lại, không gắn đợt)', () =>
        sb!.from('dong_gop_dot').delete().eq('id', id),
      ),
    addItem: (c: Omit<DongGop, 'id' | 'created_at'>) =>
      write('Đã ghi sổ đóng góp', () => sb!.from('dong_gop').insert(c)),
    deleteItem: (id: string) => write('Đã xóa dòng đóng góp', () => sb!.from('dong_gop').delete().eq('id', id)),
    addHonor: (v: Omit<VinhDanh, 'id' | 'created_at'>) =>
      write('Đã thêm vinh danh', () => sb!.from('vinh_danh').insert(v)),
    updateHonor: (id: string, patch: Partial<VinhDanh>) =>
      write('Đã cập nhật vinh danh', () => sb!.from('vinh_danh').update(patch).eq('id', id)),
    deleteHonor: (id: string) => write('Đã xóa vinh danh', () => sb!.from('vinh_danh').delete().eq('id', id)),
  };
}
