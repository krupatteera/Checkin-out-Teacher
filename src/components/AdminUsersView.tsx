import React, { useState, useEffect } from 'react';
import {
  Users,
  X,
  RefreshCw,
  Trash2,
  UserPlus,
  Search,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  AlertCircle,
  KeyRound,
  Bluetooth,
  UserCheck,
  FileSpreadsheet,
  Power,
  Edit3,
  ArrowLeft,
  Upload,
  Phone,
  Briefcase,
  Building2,
  ShieldCheck,
  Loader2,
  Save
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { UserAccount } from '../types';
import {
  getAllUsersList,
  deleteUserAccount,
  resetUserMacAddress,
  approveUserAccount,
  rejectUserAccount,
  toggleUserAccountStatus,
  updateUserProfileData
} from '../firebase';
import { Swal } from '../utils/sweetAlert';
import { compressImageBase64 } from '../utils/imageUtils';

interface AdminUsersViewProps {
  onOpenRegister: () => void;
  currentAdminUsername?: string;
  refreshTrigger?: number;
  onUserUpdated?: (updatedUser: UserAccount) => void;
}

export const AdminUsersView: React.FC<AdminUsersViewProps> = ({
  onOpenRegister,
  currentAdminUsername = 'admin',
  refreshTrigger = 0,
  onUserUpdated
}) => {
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'ACTIVE' | 'INACTIVE'>('ALL');

  // Inline sub-view state: list | detail | edit (NO popups)
  const [subView, setSubView] = useState<'list' | 'detail' | 'edit'>('list');
  const [selectedUser, setSelectedUser] = useState<UserAccount | null>(null);

  // Edit form state
  const [editForm, setEditForm] = useState({
    fullname: '',
    password: '',
    position: '',
    department: '',
    phone: '',
    role: 'teacher' as 'admin' | 'teacher',
    status: 'ACTIVE' as 'ACTIVE' | 'PENDING' | 'INACTIVE',
    img: ''
  });
  const [showEditPassword, setShowEditPassword] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const list = await getAllUsersList();
      setUsers(list);
      // Keep selectedUser synced if viewing/editing
      if (selectedUser) {
        const refreshed = list.find((item) => item.id === selectedUser.id);
        if (refreshed) {
          setSelectedUser(refreshed);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [refreshTrigger]);

  const openDetailView = (u: UserAccount) => {
    setSelectedUser(u);
    setSubView('detail');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openEditView = (u: UserAccount) => {
    setSelectedUser(u);
    setEditForm({
      fullname: u.fullname || '',
      password: u.password || '',
      position: u.position || '',
      department: u.department || '',
      phone: u.phone || '',
      role: u.role === 'admin' ? 'admin' : 'teacher',
      status: u.status || 'ACTIVE',
      img: u.img || ''
    });
    setShowEditPassword(false);
    setSubView('edit');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToList = () => {
    setSubView('list');
    setSelectedUser(null);
  };

  const handleEditImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = async (event) => {
        const raw = event.target?.result as string;
        try {
          const compressed = await compressImageBase64(raw, 320, 320, 0.8);
          setEditForm((prev) => ({ ...prev, img: compressed }));
        } catch {
          setEditForm((prev) => ({ ...prev, img: raw }));
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;

    const cleanFullname = editForm.fullname.trim();
    if (!cleanFullname) {
      Swal.fire({
        title: 'ข้อมูลไม่ครบถ้วน',
        text: 'กรุณากรอกชื่อ-นามสกุล',
        icon: 'warning',
        confirmButtonColor: '#7C3AED'
      });
      return;
    }

    if (editForm.password.trim() && editForm.password.trim().length < 4) {
      Swal.fire({
        title: 'รหัสผ่านสั้นเกินไป',
        text: 'รหัสผ่านต้องมีความยาวอย่างน้อย 4 ตัวอักษร',
        icon: 'warning',
        confirmButtonColor: '#7C3AED'
      });
      return;
    }

    if (
      selectedUser.username === currentAdminUsername &&
      (editForm.status === 'INACTIVE' || editForm.role !== 'admin')
    ) {
      Swal.fire({
        title: 'แจ้งเตือน',
        text: 'ไม่สามารถปิดการใช้งานหรือลดสิทธิ์บัญชีผู้ดูแลระบบของตนเองที่กำลังใช้งานอยู่ได้',
        icon: 'warning',
        confirmButtonColor: '#7C3AED'
      });
      return;
    }

    setSavingEdit(true);
    try {
      const updatePayload: Partial<UserAccount> = {
        fullname: cleanFullname,
        position: editForm.position.trim(),
        department: editForm.department.trim(),
        phone: editForm.phone.trim(),
        role: editForm.role,
        status: editForm.status,
        img: editForm.img
      };

      if (editForm.password.trim()) {
        updatePayload.password = editForm.password.trim();
      }

      await updateUserProfileData(selectedUser.id, updatePayload, currentAdminUsername);

      const updatedUser: UserAccount = {
        ...selectedUser,
        ...updatePayload
      };

      setUsers((prev) => prev.map((u) => (u.id === selectedUser.id ? updatedUser : u)));
      onUserUpdated?.(updatedUser);

      await Swal.fire({
        title: 'บันทึกสำเร็จ!',
        text: `แก้ไขข้อมูลของ ${cleanFullname} เรียบร้อยแล้ว`,
        icon: 'success',
        timer: 1600,
        confirmButtonColor: '#7C3AED'
      });

      setSubView('list');
      setSelectedUser(null);
    } catch (err: unknown) {
      Swal.fire({
        title: 'เกิดข้อผิดพลาด',
        text: err instanceof Error ? err.message : String(err),
        icon: 'error'
      });
    } finally {
      setSavingEdit(false);
    }
  };

  // Handle Approve User
  const handleApprove = async (u: UserAccount) => {
    const res = await Swal.fire({
      title: 'อนุมัติการใช้งาน?',
      html: `
        <div class="text-left text-xs text-slate-600 space-y-2">
          <p>คุณต้องการอนุมัติบัญชีและฐานข้อมูลใบหน้าของ <b>${u.fullname}</b> (@${u.username}) ใช่หรือไม่?</p>
          <div class="p-2.5 bg-purple-50 rounded-xl border border-purple-200">
            <p class="font-semibold text-purple-900">ตำแหน่ง: ${u.position || '-'}</p>
            <p class="text-slate-500 text-[11px]">กลุ่มสาระ: ${u.department || '-'}</p>
            ${
              u.registeredMac
                ? `<p class="text-purple-700 text-[11px] mt-1 font-mono font-medium">Bluetooth MAC: ${u.registeredMac}</p>`
                : ''
            }
            ${
              u.faceBiometrics
                ? `<p class="text-emerald-700 text-[11px] mt-1 font-medium">✓ AI Biometric: ผ่านเกณฑ์ (${u.faceBiometrics.confidence}%)</p>`
                : ''
            }
          </div>
          <p class="text-[11px] text-slate-500">*หลังจากอนุมัติ ครูสามารถเข้าสู่ระบบและลงเวลาปฏิบัติงานได้ทันที</p>
        </div>
      `,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'ยืนยันอนุมัติ',
      cancelButtonText: 'ยกเลิก',
      confirmButtonColor: '#7C3AED'
    });

    if (res.isConfirmed) {
      try {
        await approveUserAccount(u.id, currentAdminUsername);
        Swal.fire({
          title: 'อนุมัติสำเร็จ!',
          text: `อนุมัติบัญชี ${u.fullname} เรียบร้อยแล้ว ครูสามารถเข้าสู่ระบบได้ทันที`,
          icon: 'success',
          confirmButtonColor: '#7C3AED'
        });
        fetchUsers();
      } catch (err: unknown) {
        Swal.fire('ผิดพลาด', err instanceof Error ? err.message : String(err), 'error');
      }
    }
  };

  // Handle Reject User
  const handleReject = async (u: UserAccount) => {
    const res = await Swal.fire({
      title: 'ระงับ/ปฏิเสธการใช้งาน?',
      text: `ต้องการระงับการใช้งานบัญชี ${u.fullname} (${u.username}) หรือไม่`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'ระงับการใช้งาน',
      cancelButtonText: 'ยกเลิก',
      confirmButtonColor: '#EF5350'
    });

    if (res.isConfirmed) {
      try {
        await rejectUserAccount(u.id, currentAdminUsername, 'ผู้ดูแลระบบไม่อนุมัติ');
        Swal.fire('สำเร็จ', `ระงับบัญชี ${u.username} เรียบร้อยแล้ว`, 'success');
        fetchUsers();
      } catch (err: unknown) {
        Swal.fire('ผิดพลาด', err instanceof Error ? err.message : String(err), 'error');
      }
    }
  };

  // Handle Toggle User Status (เปิด - ปิด ผู้ใช้งาน)
  const handleToggleStatus = async (u: UserAccount) => {
    const isCurrentlyActive = u.status === 'ACTIVE' || !u.status;

    if (isCurrentlyActive && u.username === currentAdminUsername) {
      Swal.fire({
        title: 'แจ้งเตือน',
        text: 'คุณไม่สามารถปิดการใช้งานบัญชีผู้ดูแลระบบของตนเองที่กำลังเข้าสู่ระบบอยู่ได้',
        icon: 'warning',
        confirmButtonColor: '#7C3AED'
      });
      return;
    }

    const actionName = isCurrentlyActive ? 'ปิดการใช้งาน' : 'เปิดการใช้งาน';
    const targetStatus = isCurrentlyActive ? 'INACTIVE' : 'ACTIVE';
    const confirmColor = isCurrentlyActive ? '#EF5350' : '#10B981';

    const res = await Swal.fire({
      title: `${actionName}ผู้ใช้งาน?`,
      html: isCurrentlyActive
        ? `<div class="text-left text-xs text-slate-600 space-y-2">
             <p>คุณต้องการ<b>ปิดการใช้งาน (ระงับบัญชี)</b> ของ <b>${u.fullname}</b> (@${u.username}) ใช่หรือไม่?</p>
             <p class="text-rose-600 font-semibold text-[11px]">*เมื่อปิดการใช้งาน ครูจะไม่สามารถเข้าสู่ระบบหรือลงเวลาปฏิบัติงานได้</p>
           </div>`
        : `<div class="text-left text-xs text-slate-600 space-y-2">
             <p>คุณต้องการ<b>เปิดการใช้งาน</b>บัญชีของ <b>${u.fullname}</b> (@${u.username}) ใช่หรือไม่?</p>
             <p class="text-emerald-600 font-semibold text-[11px]">*เมื่อเปิดการใช้งาน ครูสามารถเข้าสู่ระบบและลงเวลาปฏิบัติงานได้ตามปกติ</p>
           </div>`,
      icon: isCurrentlyActive ? 'warning' : 'question',
      showCancelButton: true,
      confirmButtonText: `ยืนยัน${actionName}`,
      cancelButtonText: 'ยกเลิก',
      confirmButtonColor: confirmColor
    });

    if (res.isConfirmed) {
      try {
        await toggleUserAccountStatus(u.id, targetStatus, currentAdminUsername);
        Swal.fire({
          title: 'สำเร็จ!',
          text: `${actionName}บัญชี ${u.fullname} เรียบร้อยแล้ว`,
          icon: 'success',
          confirmButtonColor: '#7C3AED'
        });
        fetchUsers();
      } catch (err: unknown) {
        Swal.fire('ผิดพลาด', err instanceof Error ? err.message : String(err), 'error');
      }
    }
  };

  const handleResetMac = async (u: UserAccount) => {
    const res = await Swal.fire({
      title: 'รีเซ็ต Bluetooth MAC Address?',
      html: `ต้องการปลดล็อคอุปกรณ์บลูทูธของ <b>${u.fullname}</b> (${u.username}) ใช่หรือไม่?<br><span class="text-xs text-slate-500">หลังจากรีเซ็ต ระบบจะจดจำ Bluetooth MAC Address ใหม่จากเครื่องให้อัตโนมัติ เมื่อครูเข้าสู่ระบบครั้งแรก</span>`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'ยืนยันรีเซ็ต',
      cancelButtonText: 'ยกเลิก',
      confirmButtonColor: '#7C3AED'
    });

    if (res.isConfirmed) {
      try {
        const resetRes = await resetUserMacAddress(u.id);
        setSelectedUser((prev) => (prev && prev.id === u.id ? { ...prev, registeredMac: '' } : prev));
        Swal.fire('สำเร็จ', resetRes.message || 'รีเซ็ต Bluetooth MAC Address สำเร็จแล้ว ระบบจะจำค่าใหม่เมื่อเข้าระบบครั้งแรก', 'success');
        fetchUsers();
      } catch (err: unknown) {
        Swal.fire('ผิดพลาด', err instanceof Error ? err.message : String(err), 'error');
      }
    }
  };

  const handleDelete = async (u: UserAccount) => {
    if (u.username === currentAdminUsername) {
      Swal.fire({
        title: 'แจ้งเตือน',
        text: 'ไม่สามารถลบบัญชีผู้ดูแลระบบของตนเองที่กำลังใช้งานอยู่ได้',
        icon: 'warning',
        confirmButtonColor: '#7C3AED'
      });
      return;
    }

    const res = await Swal.fire({
      title: 'ยืนยันการลบสมาชิก?',
      html: `คุณต้องการลบผู้ใช้งาน <b>${u.fullname}</b> (${u.username}) ออกจากระบบใช่หรือไม่?<br><span class="text-xs text-rose-500 font-semibold">*ข้อมูลการใช้งานจะถูกลบและไม่สามารถกู้คืนได้</span>`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'ยืนยันการลบ',
      cancelButtonText: 'ยกเลิก',
      confirmButtonColor: '#EF5350'
    });

    if (res.isConfirmed) {
      try {
        await deleteUserAccount(u.id);
        Swal.fire('สำเร็จ', 'ลบผู้ใช้งานเรียบร้อยแล้ว', 'success');
        if (selectedUser && selectedUser.id === u.id) {
          handleBackToList();
        }
        fetchUsers();
      } catch (err: unknown) {
        Swal.fire('ผิดพลาด', err instanceof Error ? err.message : String(err), 'error');
      }
    }
  };

  const handleExportExcel = () => {
    if (users.length === 0) {
      Swal.fire('แจ้งเตือน', 'ไม่มีข้อมูลรายชื่อครูและบุคลากรสำหรับส่งออก', 'info');
      return;
    }

    const baseList = filteredUsers.length > 0 ? filteredUsers : users;
    const dataToExport = baseList.filter((u) => {
      if (statusFilter === 'INACTIVE') return u.status === 'INACTIVE';
      return u.status !== 'INACTIVE';
    });

    const rows = dataToExport.map((u, index) => ({
      'ลำดับ': index + 1,
      'ชื่อ-นามสกุล': u.fullname || '-',
      'ชื่อผู้ใช้งาน (User)': u.username || u.id || '-',
      'รหัสผ่าน (Password)': u.password || '-',
      'ตำแหน่ง': u.position || '-',
      'สังกัด/กลุ่มสาระ': u.department || '-',
      'เบอร์โทรศัพท์': u.phone || '-',
      'สิทธิ์การใช้งาน': u.role === 'admin' ? 'ผู้ดูแลระบบ (Admin)' : 'ครู/บุคลากร',
      'สถานะบัญชี': u.status === 'PENDING' ? 'รออนุมัติ' : u.status === 'INACTIVE' ? 'ระงับการใช้งาน' : 'ใช้งานได้ปกติ',
      'Bluetooth MAC Address': u.registeredMac || '-',
      'วันที่ลงทะเบียน': u.createdAt ? new Date(u.createdAt).toLocaleDateString('th-TH') : '-'
    }));

    const worksheet = XLSX.utils.json_to_sheet(rows);
    worksheet['!cols'] = [
      { wch: 8 },
      { wch: 28 },
      { wch: 20 },
      { wch: 18 },
      { wch: 20 },
      { wch: 24 },
      { wch: 16 },
      { wch: 20 },
      { wch: 16 },
      { wch: 24 },
      { wch: 18 }
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'รายชื่อครูและบุคลากร');

    const todayDate = new Date().toISOString().split('T')[0];
    XLSX.writeFile(workbook, `รายชื่อครูและบุคลากร_${todayDate}.xlsx`);

    Swal.fire({
      title: 'ส่งออกไฟล์สำเร็จ!',
      text: `ดาวน์โหลดไฟล์ Excel รายชื่อครูและบุคลากรเรียบร้อยแล้ว (${rows.length} รายการ)`,
      icon: 'success',
      confirmButtonColor: '#7C3AED'
    });
  };

  // Filter users based on search & status tab
  const filteredUsers = users.filter((u) => {
    const matchSearch =
      u.fullname.toLowerCase().includes(search.toLowerCase()) ||
      (u.username ? u.username.toLowerCase().includes(search.toLowerCase()) : false) ||
      (u.position && u.position.toLowerCase().includes(search.toLowerCase())) ||
      (u.department && u.department.toLowerCase().includes(search.toLowerCase())) ||
      (u.registeredMac && u.registeredMac.toLowerCase().includes(search.toLowerCase()));

    if (!matchSearch) return false;

    if (statusFilter === 'ALL') return true;
    if (statusFilter === 'PENDING') return u.status === 'PENDING';
    if (statusFilter === 'ACTIVE') return u.status === 'ACTIVE' || !u.status;
    if (statusFilter === 'INACTIVE') return u.status === 'INACTIVE';
    return true;
  });

  const pendingCount = users.filter((u) => u.status === 'PENDING').length;

  // =========================================================================
  // INLINE SUB-VIEW: EDIT TEACHER DATA
  // =========================================================================
  if (subView === 'edit' && selectedUser) {
    return (
      <div className="space-y-4 sm:space-y-6 animate-fadeIn">
        {/* Top Back Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-purple-100 shadow-sm">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleBackToList}
              className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-purple-50 text-slate-700 hover:text-[#7C3AED] text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>กลับหน้ารายชื่อ</span>
            </button>
            <div>
              <h2 className="text-base sm:text-xl font-extrabold text-slate-800 flex items-center gap-2">
                <Edit3 className="w-5 h-5 text-[#7C3AED]" /> แก้ไขข้อมูลครูและบุคลากร
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-500">
                รหัสผู้ใช้งาน: <span className="font-mono font-bold text-[#7C3AED]">@{selectedUser.username || selectedUser.id}</span>
              </p>
            </div>
          </div>
        </div>

        {/* Inline Edit Card */}
        <form onSubmit={handleSaveEdit} className="bg-white rounded-2xl sm:rounded-3xl border border-purple-100 shadow-sm overflow-hidden">
          <div className="p-4 sm:p-6 bg-gradient-to-r from-[#7C3AED] via-[#8B5CF6] to-[#A78BFA] text-white flex flex-col sm:flex-row items-center gap-4">
            <div
              onClick={() => document.getElementById('adminEditTeacherImg')?.click()}
              className="relative w-24 h-24 rounded-2xl border-2 border-dashed border-white/70 hover:border-white flex flex-col items-center justify-center cursor-pointer overflow-hidden bg-white/15 transition-all group shrink-0"
            >
              {editForm.img ? (
                <img src={editForm.img} alt={editForm.fullname} className="w-full h-full object-cover" />
              ) : (
                <div className="flex flex-col items-center justify-center text-white">
                  <Upload className="w-6 h-6" />
                  <span className="text-[10px] mt-1 font-medium">อัปโหลดรูป</span>
                </div>
              )}
              <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-[10px] font-bold transition-opacity">
                เปลี่ยนรูปถ่าย
              </div>
            </div>
            <input
              id="adminEditTeacherImg"
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleEditImageChange}
            />

            <div className="text-center sm:text-left flex-1 min-w-0">
              <h3 className="font-extrabold text-lg sm:text-xl truncate">
                {editForm.fullname || selectedUser.fullname}
              </h3>
              <p className="text-xs text-purple-100 mt-0.5">
                {editForm.position || 'ยังไม่ระบุตำแหน่ง'} &bull; {editForm.department || 'ยังไม่ระบุกลุ่มสาระ/แผนก'}
              </p>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mt-2.5">
                <button
                  type="button"
                  onClick={() => document.getElementById('adminEditTeacherImg')?.click()}
                  className="px-3 py-1 rounded-xl bg-white/20 hover:bg-white/30 text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" /> เปลี่ยนรูปโปรไฟล์
                </button>
                {editForm.img && (
                  <button
                    type="button"
                    onClick={() => setEditForm((prev) => ({ ...prev, img: '' }))}
                    className="px-3 py-1 rounded-xl bg-rose-500/80 hover:bg-rose-600 text-white text-[11px] font-bold cursor-pointer transition-colors"
                  >
                    ลบรูป
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="p-4 sm:p-6 space-y-5 text-xs sm:text-sm">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Fullname */}
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  ชื่อ-นามสกุล <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="เช่น นายสมชาย ใจดี"
                  value={editForm.fullname}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, fullname: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-purple-200 focus:border-[#7C3AED] text-sm bg-slate-50/50 font-medium text-slate-800"
                />
              </div>

              {/* Username (Read-only) & Password */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  ชื่อผู้ใช้งาน (Username)
                </label>
                <div className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-100 text-slate-500 font-mono text-sm font-bold flex items-center justify-between">
                  <span>@{selectedUser.username || selectedUser.id}</span>
                  <span className="text-[10px] font-sans font-semibold bg-slate-200 text-slate-600 px-2 py-0.5 rounded-md">
                    รหัสอ้างอิงหลัก
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  รหัสผ่าน (Password)
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type={showEditPassword ? 'text' : 'password'}
                    placeholder="กรอกรหัสผ่านใหม่ (อย่างน้อย 4 ตัวอักษร)"
                    value={editForm.password}
                    onChange={(e) => setEditForm((prev) => ({ ...prev, password: e.target.value }))}
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-purple-200 focus:border-[#7C3AED] text-sm bg-slate-50/50 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowEditPassword(!showEditPassword)}
                    className="absolute right-3 top-2.5 p-0.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                    title={showEditPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                  >
                    {showEditPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Position */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">ตำแหน่ง</label>
                <div className="relative">
                  <Briefcase className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    placeholder="เช่น ครูชำนาญการ, พนักงานราชการ"
                    value={editForm.position}
                    onChange={(e) => setEditForm((prev) => ({ ...prev, position: e.target.value }))}
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-purple-200 focus:border-[#7C3AED] text-sm bg-slate-50/50"
                  />
                </div>
              </div>

              {/* Department */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">กลุ่มสาระ / สังกัด / แผนก</label>
                <div className="relative">
                  <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    placeholder="เช่น กลุ่มสาระการเรียนรู้คณิตศาสตร์"
                    value={editForm.department}
                    onChange={(e) => setEditForm((prev) => ({ ...prev, department: e.target.value }))}
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-purple-200 focus:border-[#7C3AED] text-sm bg-slate-50/50"
                  />
                </div>
              </div>

              {/* Phone */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">เบอร์โทรศัพท์</label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="tel"
                    placeholder="เช่น 081-234-5678"
                    value={editForm.phone}
                    onChange={(e) => setEditForm((prev) => ({ ...prev, phone: e.target.value }))}
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-purple-200 focus:border-[#7C3AED] text-sm bg-slate-50/50 font-mono"
                  />
                </div>
              </div>

              {/* Role */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">สิทธิ์การใช้งาน (Role)</label>
                <div className="relative">
                  <ShieldCheck className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <select
                    value={editForm.role}
                    onChange={(e) =>
                      setEditForm((prev) => ({ ...prev, role: e.target.value as 'admin' | 'teacher' }))
                    }
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-purple-200 focus:border-[#7C3AED] text-sm bg-slate-50/50 font-bold text-slate-700 cursor-pointer"
                  >
                    <option value="teacher">ครู / บุคลากร (Teacher)</option>
                    <option value="admin">ผู้ดูแลระบบ (Admin)</option>
                  </select>
                </div>
              </div>

              {/* Account Status */}
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1.5">สถานะบัญชี</label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setEditForm((prev) => ({ ...prev, status: 'ACTIVE' }))}
                    className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-all ${
                      editForm.status === 'ACTIVE'
                        ? 'bg-emerald-600 text-white border-emerald-700 shadow-sm'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-emerald-50 hover:text-emerald-700'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" /> ใช้งานได้ปกติ (Active)
                  </button>

                  <button
                    type="button"
                    onClick={() => setEditForm((prev) => ({ ...prev, status: 'PENDING' }))}
                    className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-all ${
                      editForm.status === 'PENDING'
                        ? 'bg-amber-500 text-white border-amber-600 shadow-sm'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-amber-50 hover:text-amber-700'
                    }`}
                  >
                    <Clock className="w-4 h-4" /> รออนุมัติ (Pending)
                  </button>

                  <button
                    type="button"
                    onClick={() => setEditForm((prev) => ({ ...prev, status: 'INACTIVE' }))}
                    className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-all ${
                      editForm.status === 'INACTIVE'
                        ? 'bg-rose-600 text-white border-rose-700 shadow-sm'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-rose-50 hover:text-rose-700'
                    }`}
                  >
                    <AlertCircle className="w-4 h-4" /> ปิดใช้งาน / ระงับบัญชี
                  </button>
                </div>
              </div>
            </div>

            {/* Bluetooth MAC Info Box */}
            <div className="p-3.5 bg-purple-50/70 rounded-2xl border border-purple-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-purple-100 rounded-xl text-purple-700 shrink-0">
                  <Bluetooth className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-800">Bluetooth MAC Address ที่ลงทะเบียนไว้</div>
                  <div className="font-mono text-xs text-purple-900 font-semibold mt-0.5">
                    {selectedUser.registeredMac || 'ยังไม่ได้ผูกอุปกรณ์บลูทูธ'}
                  </div>
                </div>
              </div>
              {selectedUser.registeredMac && (
                <button
                  type="button"
                  onClick={() => handleResetMac(selectedUser)}
                  className="self-start sm:self-auto px-3 py-1.5 rounded-xl bg-white border border-purple-200 text-purple-700 hover:bg-purple-100 text-xs font-bold cursor-pointer transition-colors"
                >
                  รีเซ็ตอุปกรณ์บลูทูธ
                </button>
              )}
            </div>

            {/* Action Buttons */}
            <div className="pt-2 flex flex-col-reverse sm:flex-row items-center justify-end gap-2.5 border-t border-slate-100">
              <button
                type="button"
                onClick={handleBackToList}
                className="w-full sm:w-auto px-5 py-3 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 font-bold text-xs cursor-pointer transition-colors"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="w-full sm:w-auto px-6 py-3 rounded-xl bg-gradient-to-r from-[#7C3AED] via-[#8B5CF6] to-[#A78BFA] hover:opacity-95 text-white font-bold text-xs shadow-md shadow-purple-900/20 disabled:opacity-50 inline-flex items-center justify-center gap-2 cursor-pointer transition-all"
              >
                {savingEdit ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> กำลังบันทึกข้อมูล...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" /> บันทึกการแก้ไขข้อมูลครู
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    );
  }

  // =========================================================================
  // INLINE SUB-VIEW: VIEW TEACHER DETAIL (NO POPUP)
  // =========================================================================
  if (subView === 'detail' && selectedUser) {
    return (
      <div className="space-y-4 sm:space-y-6 animate-fadeIn">
        {/* Top Back Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-purple-100 shadow-sm">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleBackToList}
              className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-purple-50 text-slate-700 hover:text-[#7C3AED] text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>กลับหน้ารายชื่อ</span>
            </button>
            <div>
              <h2 className="text-base sm:text-xl font-extrabold text-slate-800 flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-[#7C3AED]" /> ข้อมูลบัญชีครูและบุคลากร
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-500">
                รายละเอียดข้อมูลส่วนตัว สิทธิ์การใช้งาน และอุปกรณ์ที่ผูกไว้
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => openEditView(selectedUser)}
            className="self-start sm:self-auto px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs cursor-pointer transition-colors"
          >
            <Edit3 className="w-4 h-4" /> แก้ไขข้อมูลครูคนนี้
          </button>
        </div>

        {/* Inline Profile Detail Card */}
        <div className="bg-white rounded-2xl sm:rounded-3xl border border-purple-100 shadow-sm p-5 sm:p-8 max-w-3xl mx-auto">
          <div className="flex flex-col items-center">
            <div className="relative w-28 h-28 sm:w-32 sm:h-32 rounded-2xl overflow-hidden border-2 border-purple-300 shadow-md mb-3 bg-purple-50">
              <img
                src={
                  selectedUser.img ||
                  `https://ui-avatars.com/api/?name=${encodeURIComponent(
                    selectedUser.fullname
                  )}&background=8B5CF6&color=fff`
                }
                alt={selectedUser.fullname}
                className="w-full h-full object-cover"
              />
            </div>

            <h3 className="font-extrabold text-slate-900 text-lg sm:text-xl text-center">
              {selectedUser.fullname}
            </h3>
            <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
              <span className="text-xs text-purple-700 font-bold">
                {selectedUser.position || 'ครูผู้สอน'}
              </span>
              <span className="text-slate-300">&bull;</span>
              <span className="text-xs text-slate-500">
                {selectedUser.department || 'ไม่ระบุกลุ่มสาระ'}
              </span>
            </div>
            {selectedUser.phone && (
              <p className="text-xs text-slate-500 mt-1">โทร: {selectedUser.phone}</p>
            )}

            {/* Status Badge */}
            <div className="mt-3">
              {selectedUser.status === 'PENDING' ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-bold text-xs bg-amber-100 text-amber-800 border border-amber-300">
                  <Clock className="w-3.5 h-3.5 text-amber-600" /> รออนุมัติการใช้งาน (Pending)
                </span>
              ) : selectedUser.status === 'INACTIVE' ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-bold text-xs bg-rose-100 text-rose-700 border border-rose-200">
                  <AlertCircle className="w-3.5 h-3.5 text-rose-600" /> ระงับการใช้งาน
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-bold text-xs bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> อนุมัติใช้งานแล้ว (Active)
                </span>
              )}
            </div>

            {/* Account Credentials Card */}
            <div className="w-full mt-5 p-4 bg-purple-50/70 rounded-2xl border border-purple-200 text-xs">
              <div className="flex items-center gap-2 font-bold text-slate-800 mb-2">
                <KeyRound className="w-4 h-4 text-[#7C3AED]" />
                <span>ข้อมูลเข้าสู่ระบบ (User & Password)</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="p-3 bg-white rounded-xl border border-purple-100 shadow-2xs">
                  <span className="text-[10px] text-slate-400 block font-medium">ชื่อผู้ใช้งาน (Username)</span>
                  <span className="font-bold text-purple-900 font-mono text-sm">
                    @{selectedUser.username || selectedUser.id}
                  </span>
                </div>
                <div className="p-3 bg-white rounded-xl border border-purple-100 shadow-2xs">
                  <span className="text-[10px] text-slate-400 block font-medium">รหัสผ่าน (Password)</span>
                  <span className="font-bold text-slate-800 font-mono text-sm">
                    {selectedUser.password || 'ไม่ได้กำหนด'}
                  </span>
                </div>
              </div>
            </div>

            {/* Bluetooth Device MAC Address Card */}
            <div className="w-full mt-3 p-4 bg-purple-50/60 rounded-2xl border border-purple-200 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-purple-100 rounded-xl text-purple-700 shrink-0">
                  <Bluetooth className="w-4 h-4" />
                </div>
                <div>
                  <div className="font-bold text-slate-800 flex items-center gap-1.5">
                    <span>Bluetooth MAC Address</span>
                    {selectedUser.registeredMac && (
                      <span className="text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded-md font-bold">
                        ผูกเครื่องแล้ว
                      </span>
                    )}
                  </div>
                  <div className="font-mono text-purple-900 text-xs font-semibold mt-0.5">
                    {selectedUser.registeredMac || 'ยังไม่ได้ผูกอุปกรณ์บลูทูธ'}
                  </div>
                </div>
              </div>

              {selectedUser.registeredMac && (
                <button
                  type="button"
                  onClick={() => handleResetMac(selectedUser)}
                  className="self-start sm:self-auto px-3 py-1.5 text-xs font-bold text-purple-700 bg-white hover:bg-purple-100 rounded-xl border border-purple-200 cursor-pointer transition-colors"
                >
                  รีเซ็ตเครื่อง
                </button>
              )}
            </div>

            {/* Action buttons */}
            <div className="w-full mt-5 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => openEditView(selectedUser)}
                className="flex-1 min-w-[140px] py-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm cursor-pointer transition-colors"
              >
                <Edit3 className="w-4 h-4" /> แก้ไขข้อมูลครู
              </button>

              {selectedUser.status === 'PENDING' ? (
                <button
                  type="button"
                  onClick={() => handleApprove(selectedUser)}
                  className="flex-1 min-w-[140px] py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" /> อนุมัติการใช้งาน
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleToggleStatus(selectedUser)}
                  className={`flex-1 min-w-[140px] py-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 shadow-2xs cursor-pointer border transition-all ${
                    selectedUser.status === 'ACTIVE' || !selectedUser.status
                      ? 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                      : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                  }`}
                >
                  <Power className="w-4 h-4" />
                  <span>
                    {selectedUser.status === 'ACTIVE' || !selectedUser.status
                      ? 'ปิดการใช้งานบัญชี'
                      : 'เปิดการใช้งานบัญชี'}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={handleBackToList}
                className="flex-1 min-w-[120px] py-3 rounded-xl border border-slate-200 text-slate-700 font-bold text-xs hover:bg-slate-50 cursor-pointer text-center"
              >
                กลับหน้ารายชื่อ
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // MAIN VIEW: INLINE USER MANAGEMENT LIST (NO POPUP)
  // =========================================================================
  return (
    <div className="space-y-4 sm:space-y-6 animate-fadeIn">
      {/* Header Banner */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-purple-100 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 sm:p-3 rounded-2xl bg-gradient-to-br from-[#7C3AED] to-[#8B5CF6] text-white shadow-sm shrink-0">
            <Users className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-800">
              จัดการรายชื่อครูและบุคลากร
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
              อนุมัติสมาชิกใหม่ &bull; แก้ไขข้อมูลครู &bull; เปิด-ปิดการใช้งาน &bull; รีเซ็ต Bluetooth MAC
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={fetchUsers}
            className="px-3 py-2 bg-slate-50 hover:bg-purple-50 text-slate-600 hover:text-[#7C3AED] rounded-xl border border-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            title="รีเฟรชข้อมูล"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>รีเฟรช</span>
          </button>

          <button
            type="button"
            onClick={handleExportExcel}
            className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shadow-xs cursor-pointer transition-all"
            title="ส่งออกรายชื่อครูและบุคลากรเป็นไฟล์ Excel (.xlsx)"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>ส่งออก Excel</span>
          </button>

          <button
            type="button"
            onClick={onOpenRegister}
            className="px-3.5 py-2 bg-[#7C3AED] hover:bg-[#6D28D9] text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shadow-xs cursor-pointer transition-all"
          >
            <UserPlus className="w-4 h-4" />
            <span>เพิ่มครูใหม่</span>
          </button>
        </div>
      </div>

      {/* Filters & Search Card */}
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-purple-100 shadow-sm overflow-hidden">
        <div className="p-3.5 sm:p-5 border-b border-purple-50 flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-purple-50/30">
          {/* Status Tabs */}
          <div className="flex items-center gap-1.5 p-1 bg-white rounded-2xl border border-purple-100 shadow-2xs w-full lg:w-auto overflow-x-auto">
            <button
              type="button"
              onClick={() => setStatusFilter('ALL')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                statusFilter === 'ALL'
                  ? 'bg-[#7C3AED] text-white shadow-xs'
                  : 'text-slate-600 hover:text-purple-700 hover:bg-purple-50'
              }`}
            >
              ทั้งหมด ({users.length})
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter('PENDING')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                statusFilter === 'PENDING'
                  ? 'bg-amber-500 text-white shadow-xs'
                  : 'text-amber-800 hover:bg-amber-50'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>รออนุมัติ</span>
              {pendingCount > 0 && (
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                    statusFilter === 'PENDING' ? 'bg-white text-amber-700' : 'bg-amber-200 text-amber-900'
                  }`}
                >
                  {pendingCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter('ACTIVE')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                statusFilter === 'ACTIVE'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-emerald-700 hover:bg-emerald-50'
              }`}
            >
              ใช้งานได้ ({users.filter((u) => u.status === 'ACTIVE' || !u.status).length})
            </button>

            <button
              type="button"
              onClick={() => setStatusFilter('INACTIVE')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                statusFilter === 'INACTIVE'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-rose-700 hover:bg-rose-50'
              }`}
            >
              ระงับ ({users.filter((u) => u.status === 'INACTIVE').length})
            </button>
          </div>

          {/* Search Input */}
          <div className="relative w-full lg:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
            <input
              type="text"
              placeholder="ค้นหาชื่อ-นามสกุล, ตำแหน่ง, สาระ, MAC..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-white rounded-xl border border-purple-100 text-xs focus:outline-none focus:ring-2 focus:ring-purple-200 focus:border-[#7C3AED]"
            />
          </div>
        </div>

        {/* Table Content */}
        <div className="p-2 sm:p-4">
          {loading && users.length === 0 ? (
            <div className="py-16 text-center text-slate-400">
              <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-2 text-[#7C3AED]" />
              <p className="text-xs">กำลังโหลดรายชื่อ...</p>
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="py-16 text-center text-slate-400">
              <Users className="w-12 h-12 mx-auto mb-2 opacity-30" />
              <p className="text-sm font-medium">ไม่พบรายชื่อครูและบุคลากร</p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-purple-100 shadow-2xs">
              <table className="w-full text-left text-xs min-w-[820px]">
                <thead className="bg-purple-50/70 text-slate-600 font-bold border-b border-purple-100 uppercase text-[11px] tracking-wider">
                  <tr>
                    <th className="px-4 py-3">ครู / บุคลากร</th>
                    <th className="px-4 py-3">User & Password</th>
                    <th className="px-4 py-3">ตำแหน่ง / สาระ</th>
                    <th className="px-4 py-3">สถานะ</th>
                    <th className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <Bluetooth className="w-3.5 h-3.5 text-purple-600" />
                        <span>Bluetooth MAC</span>
                      </div>
                    </th>
                    <th className="px-4 py-3 text-right">การจัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-purple-50">
                  {filteredUsers.map((u) => {
                    const isPending = u.status === 'PENDING';

                    return (
                      <tr
                        key={u.id}
                        className={`hover:bg-purple-50/40 transition-colors ${
                          isPending ? 'bg-amber-50/30' : ''
                        }`}
                      >
                        {/* Name and Avatar */}
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <div className="w-9 h-9 rounded-xl overflow-hidden bg-purple-100 border border-purple-200 shrink-0 flex items-center justify-center">
                              {u.img ? (
                                <img src={u.img} alt={u.fullname} className="w-full h-full object-cover" />
                              ) : (
                                <span className="text-xs font-bold text-[#7C3AED]">{u.fullname.slice(0, 1)}</span>
                              )}
                            </div>
                            <div>
                              <div className="font-bold text-slate-900 flex items-center gap-1.5">
                                <span>{u.fullname}</span>
                                {u.role === 'admin' && (
                                  <span className="text-[9px] px-1.5 py-0.5 rounded-md bg-purple-100 text-purple-800 font-bold border border-purple-200">
                                    Admin
                                  </span>
                                )}
                              </div>
                              {u.phone && (
                                <div className="text-[10px] text-slate-400">โทร: {u.phone}</div>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Username & Password */}
                        <td className="px-4 py-3">
                          <div className="font-mono font-bold text-[#7C3AED] bg-purple-50 px-2 py-0.5 rounded-lg border border-purple-100 w-fit text-xs">
                            @{u.username || u.id}
                          </div>
                          {u.password && (
                            <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                              Pass: <span className="text-slate-800 font-semibold">{u.password}</span>
                            </div>
                          )}
                        </td>

                        {/* Position / Dept */}
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-700">{u.position || '-'}</div>
                          <div className="text-[11px] text-slate-400">{u.department || '-'}</div>
                        </td>

                        {/* Status Badge */}
                        <td className="px-4 py-3">
                          {isPending ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-bold text-[10px] bg-amber-100 text-amber-800 border border-amber-300">
                              <Clock className="w-3 h-3 text-amber-600" />
                              <span>รออนุมัติ (Pending)</span>
                            </span>
                          ) : u.status === 'INACTIVE' ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-bold text-[10px] bg-rose-100 text-rose-700 border border-rose-200">
                              <AlertCircle className="w-3 h-3 text-rose-600" />
                              <span>ระงับการใช้งาน</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-bold text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              <span>อนุมัติแล้ว (Active)</span>
                            </span>
                          )}
                        </td>

                        {/* Bluetooth MAC Address */}
                        <td className="px-4 py-3">
                          {u.registeredMac ? (
                            <div className="flex items-center gap-1 font-mono text-[11px] text-purple-900 bg-purple-50 px-2.5 py-1 rounded-lg w-fit border border-purple-200">
                              <Bluetooth className="w-3.5 h-3.5 text-purple-600" />
                              <span>{u.registeredMac}</span>
                            </div>
                          ) : (
                            <span className="text-slate-400 italic text-[11px]">ยังไม่ผูก</span>
                          )}
                        </td>

                        {/* Action Buttons */}
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {/* APPROVE BUTTON (Visible for Pending) */}
                            {isPending ? (
                              <button
                                type="button"
                                onClick={() => handleApprove(u)}
                                className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold text-xs flex items-center gap-1 shadow-xs cursor-pointer transition-all"
                                title="อนุมัติสมาชิกให้เข้าใช้งาน"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" /> อนุมัติ
                              </button>
                            ) : (
                              /* ฟังก์ชั่น เปิด-ปิด ผู้ใช้งาน (Toggle Switch) */
                              <button
                                type="button"
                                onClick={() => handleToggleStatus(u)}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer border shadow-2xs ${
                                  u.status === 'ACTIVE' || !u.status
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                                    : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                                }`}
                                title={
                                  u.status === 'ACTIVE' || !u.status
                                    ? 'สถานะ: เปิดใช้งาน (คลิกเพื่อปิดใช้งาน/ระงับบัญชี)'
                                    : 'สถานะ: ปิดใช้งาน (คลิกเพื่อเปิดใช้งานบัญชี)'
                                }
                              >
                                <span
                                  className={`w-7 h-4 flex items-center rounded-full p-0.5 transition-colors ${
                                    u.status === 'ACTIVE' || !u.status
                                      ? 'bg-emerald-500 justify-end'
                                      : 'bg-slate-300 justify-start'
                                  }`}
                                >
                                  <span className="w-3 h-3 bg-white rounded-full shadow-xs"></span>
                                </span>
                                <span className="text-[11px] font-bold">
                                  {u.status === 'ACTIVE' || !u.status ? 'เปิดใช้งาน' : 'ปิดใช้งาน'}
                                </span>
                              </button>
                            )}

                            {/* Edit User Button */}
                            <button
                              type="button"
                              onClick={() => openEditView(u)}
                              className="px-2.5 py-1.5 rounded-xl bg-amber-50 text-amber-700 hover:bg-amber-500 hover:text-white font-bold text-xs flex items-center gap-1 border border-amber-200 transition-colors cursor-pointer"
                              title="แก้ไขข้อมูลครู"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>แก้ไข</span>
                            </button>

                            {/* View Detail button */}
                            <button
                              type="button"
                              onClick={() => openDetailView(u)}
                              className="px-2.5 py-1.5 rounded-xl bg-purple-50 text-[#7C3AED] hover:bg-[#7C3AED] hover:text-white font-bold text-xs flex items-center gap-1 border border-purple-200 transition-colors cursor-pointer"
                              title="ดูรายละเอียดข้อมูลครู"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>ดูข้อมูล</span>
                            </button>

                            {/* Reset Bluetooth MAC */}
                            <button
                              type="button"
                              onClick={() => handleResetMac(u)}
                              className="p-1.5 rounded-lg text-purple-700 hover:bg-purple-100 transition-colors cursor-pointer"
                              title="รีเซ็ต Bluetooth MAC Address ให้ผูกเครื่องใหม่"
                            >
                              <Bluetooth className="w-4 h-4" />
                            </button>

                            {/* Reject / Delete */}
                            {isPending ? (
                              <button
                                type="button"
                                onClick={() => handleReject(u)}
                                className="p-1.5 rounded-lg text-amber-700 hover:bg-amber-100 transition-colors cursor-pointer"
                                title="ปฏิเสธคำขอ"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleDelete(u)}
                                className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-100 transition-colors cursor-pointer"
                                title="ลบผู้ใช้"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Footer Count */}
        <div className="px-5 py-3 bg-slate-50 border-t border-purple-100 flex items-center justify-between text-xs text-slate-500 font-medium">
          <span>แสดง {filteredUsers.length} จากทั้งหมด {users.length} รายชื่อ</span>
          <span>จัดการข้อมูลครูและบุคลากรภายในหน้า</span>
        </div>
      </div>
    </div>
  );
};
