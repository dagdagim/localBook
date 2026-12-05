import React, { useCallback, useEffect, useState } from 'react';
import { ADMIN_PERMISSIONS, type AdminPermission, type UserRole } from '@localbook/shared';
import { useI18n } from '../../contexts/I18nContext';
import { useToast } from '../../contexts/ToastContext';
import { ApiClientError, apiRequest } from '../../services/api';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/FormControls';
import { Modal } from '../../components/ui/Modal';

interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  adminPermissions: AdminPermission[];
  isSuspended: boolean;
  emailVerifiedAt?: string | null;
  createdAt: string;
  _count: { businesses: number; bookings: number };
}

export function AdminUsersPage() {
  const { t } = useI18n();
  const { toast } = useToast();

  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [roleFilter, setRoleFilter] = useState('');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<AdminUserRow | null>(null);
  const [editRole, setEditRole] = useState<UserRole>('CUSTOMER');
  const [editPerms, setEditPerms] = useState<AdminPermission[]>([]);

  const load = useCallback(() => {
    const params = new URLSearchParams();
    if (roleFilter) params.set('role', roleFilter);
    if (search.trim()) params.set('q', search.trim());
    apiRequest<AdminUserRow[]>(`/admin/users?${params.toString()}`)
      .then((res) => setUsers(res.data))
      .catch(() => {});
  }, [roleFilter, search]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleSuspend = async (u: AdminUserRow) => {
    try {
      await apiRequest(`/admin/users/${u.id}`, {
        method: 'PATCH',
        body: { isSuspended: !u.isSuspended },
      });
      toast({
        tone: 'info',
        title: u.isSuspended ? 'Account unsuspended' : 'Account suspended',
      });
      load();
    } catch (err) {
      toast({
        tone: 'error',
        title: 'Action failed',
        description: err instanceof ApiClientError ? err.message : undefined,
      });
    }
  };

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    await apiRequest(`/admin/users/${editing.id}`, {
      method: 'PATCH',
      body: {
        role: editRole,
        adminPermissions: editRole === 'ADMIN' ? editPerms : [],
      },
    });
    toast({ tone: 'success', title: 'User role & permissions updated' });
    setEditing(null);
    load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-editorial text-3xl font-medium text-ink-primary">{t.admin.users}</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Manage customer, business owner, and granular administrator permissions.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {['', 'CUSTOMER', 'BUSINESS_OWNER', 'ADMIN'].map((r) => (
            <button
              key={r || 'all'}
              type="button"
              onClick={() => setRoleFilter(r)}
              className={`rounded-full border px-3 py-1 text-xs font-medium ${
                roleFilter === r
                  ? 'border-ink-primary bg-ink-primary text-white'
                  : 'border-border-hairline bg-elevated text-ink-secondary'
              }`}
            >
              {r || 'All Roles'}
            </button>
          ))}
        </div>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name or email..."
          className="w-64 rounded-md border border-border-hairline bg-elevated px-3 py-1.5 text-xs focus:border-accent focus:outline-none"
        />
      </div>

      <div className="overflow-x-auto rounded-card border border-border-hairline bg-elevated p-5">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border-hairline text-ink-muted">
            <tr>
              <th className="py-2 pr-4 font-semibold">User</th>
              <th className="py-2 pr-4 font-semibold">Role</th>
              <th className="py-2 pr-4 font-semibold">Activity</th>
              <th className="py-2 pr-4 font-semibold">Status</th>
              <th className="py-2 font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-hairline">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="py-3 pr-4">
                  <p className="font-semibold text-ink-primary">{u.name}</p>
                  <p className="text-[11px] text-ink-muted">{u.email}</p>
                </td>
                <td className="py-3 pr-4">
                  <Badge tone={u.role === 'ADMIN' ? 'accent' : 'neutral'}>{u.role}</Badge>
                </td>
                <td className="py-3 pr-4 tabular-nums text-ink-secondary">
                  {u._count.bookings} bookings · {u._count.businesses} listings
                </td>
                <td className="py-3 pr-4">
                  <Badge tone={u.isSuspended ? 'crimson' : 'sage'}>
                    {u.isSuspended ? 'Suspended' : 'Active'}
                  </Badge>
                </td>
                <td className="py-3">
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setEditing(u);
                        setEditRole(u.role);
                        setEditPerms(u.adminPermissions);
                      }}
                    >
                      Permissions
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className={u.isSuspended ? 'text-sage' : 'text-crimson'}
                      onClick={() => toggleSuspend(u)}
                    >
                      {u.isSuspended ? 'Unsuspend' : 'Suspend'}
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={`Role & Permissions — ${editing?.name || ''}`}
      >
        <form onSubmit={handleSaveRole} className="space-y-4">
          <Select
            label="Role"
            value={editRole}
            onChange={(e) => setEditRole(e.target.value as UserRole)}
          >
            <option value="CUSTOMER">CUSTOMER</option>
            <option value="BUSINESS_OWNER">BUSINESS_OWNER</option>
            <option value="ADMIN">ADMIN</option>
          </Select>

          {editRole === 'ADMIN' && (
            <div className="space-y-2">
              <span className="block text-xs font-semibold text-ink-secondary">
                Admin Role Permissions
              </span>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {ADMIN_PERMISSIONS.map((perm) => {
                  const checked = editPerms.includes(perm);
                  return (
                    <label key={perm} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          setEditPerms((prev) =>
                            e.target.checked ? [...prev, perm] : prev.filter((x) => x !== perm),
                          );
                        }}
                      />
                      <span>{perm}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setEditing(null)}>
              {t.common.cancel}
            </Button>
            <Button type="submit">Save Role</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
