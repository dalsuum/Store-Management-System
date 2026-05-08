import React, { useState, useEffect } from 'react';
import {
  Search,
  Edit,
  Trash2,
  Users as UsersIcon,
  UserPlus,
  Shield,
  Mail,
  Phone,
  ShoppingBag,
  Key,
  Lock
} from 'lucide-react';
import { usersAPI } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import LoadingSpinner from '../../components/UI/LoadingSpinner';
import toast from 'react-hot-toast';

const TABS = [
  { id: 'admin', label: 'Admin Users', icon: Shield, roles: ['admin', 'staff'] },
  { id: 'customer', label: 'Customers', icon: ShoppingBag, roles: ['customer'] }
];

const RoleBadge = ({ role }) => {
  const colors = {
    admin: 'bg-purple-100 text-purple-800',
    staff: 'bg-blue-100 text-blue-800',
    customer: 'bg-green-100 text-green-800'
  };
  return (
    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${colors[role] || 'bg-gray-100 text-gray-800'}`}>
      {role}
    </span>
  );
};

const UsersPage = () => {
  const { user: currentUser } = useAuth();
  const isSuperAdmin = currentUser?.role === 'admin' && !currentUser?.permissions;
  const [activeTab, setActiveTab] = useState('admin');
  const [users, setUsers] = useState([]);
  const [permissionsTarget, setPermissionsTarget] = useState(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0 });
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [resetPasswordTarget, setResetPasswordTarget] = useState(null);
  const [stats, setStats] = useState({
    total_users: 0,
    customers: 0,
    staff: 0,
    admins: 0,
    new_users_last_30_days: 0,
    active_users_last_30_days: 0
  });

  const currentTab = TABS.find(t => t.id === activeTab);
  const defaultRole = activeTab === 'admin' ? 'staff' : 'customer';

  const [formData, setFormData] = useState({ name: '', email: '', phone: '', role: defaultRole, user_id: '', password: '' });

  useEffect(() => {
    setSearchTerm('');
    setPagination(prev => ({ ...prev, page: 1 }));
  }, [activeTab]);

  useEffect(() => {
    fetchUsers();
  }, [activeTab, pagination.page, searchTerm]);

  useEffect(() => {
    fetchUserStats();
  }, []);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const responses = await Promise.all(
        currentTab.roles.map(role =>
          usersAPI.getUsers({ page: pagination.page, limit: pagination.limit, search: searchTerm, role })
        )
      );
      const merged = responses.flatMap(r => r.data.users || []);
      const total = responses.reduce((sum, r) => sum + (r.data.pagination?.total || 0), 0);
      setUsers(merged);
      setPagination(prev => ({ ...prev, total }));
    } catch (error) {
      toast.error('Failed to load users');
    } finally {
      setLoading(false);
    }
  };

  const fetchUserStats = async () => {
    try {
      const response = await usersAPI.getUserStats();
      setStats(response.data);
    } catch (error) {
      console.error('Failed to fetch user stats:', error);
    }
  };

  const handleAddUser = async (e) => {
    e.preventDefault();
    try {
      await usersAPI.createUser(formData);
      toast.success('User created successfully');
      setShowAddModal(false);
      resetForm();
      fetchUsers();
      fetchUserStats();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to create user');
    }
  };

  const handleEditUser = async (e) => {
    e.preventDefault();
    try {
      await usersAPI.updateUser(selectedUser.id, formData);
      toast.success('User updated successfully');
      setShowEditModal(false);
      resetForm();
      fetchUsers();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to update user');
    }
  };

  const handleDeleteUser = async (userId) => {
    if (!window.confirm('Are you sure you want to delete this user?')) return;
    try {
      await usersAPI.deleteUser(userId);
      toast.success('User deleted successfully');
      fetchUsers();
      fetchUserStats();
    } catch (error) {
      toast.error('Failed to delete user');
    }
  };

  const openEditModal = (user) => {
    setSelectedUser(user);
    setFormData({ name: user.name, email: user.email, phone: user.phone || '', role: user.role });
    setShowEditModal(true);
  };

  const resetForm = () => {
    setFormData({ name: '', email: '', phone: '', role: defaultRole, user_id: '', password: '' });
    setSelectedUser(null);
  };

  const formatDate = (dateString) => new Date(dateString).toLocaleDateString();

  const adminCount = stats.admins + stats.staff;
  const customerCount = stats.customers;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Users</h1>
          <p className="text-gray-600">Manage system users and customers separately</p>
        </div>
        <button
          onClick={() => { resetForm(); setShowAddModal(true); }}
          className="btn-primary"
        >
          <UserPlus className="w-5 h-5 mr-2" />
          Add {activeTab === 'admin' ? 'Admin User' : 'Customer'}
        </button>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-lg shadow-sm p-4 flex items-center gap-3">
          <div className="p-2 bg-purple-100 rounded-lg">
            <Shield className="w-6 h-6 text-purple-600" />
          </div>
          <div>
            <p className="text-2xl font-bold text-gray-900">{stats.admins}</p>
            <p className="text-sm text-gray-500">Admins</p>
          </div>
        </div>
        <div className="bg-white rounded-lg shadow-sm p-4 flex items-center gap-3">
          <div className="p-2 bg-blue-100 rounded-lg">
            <UsersIcon className="w-6 h-6 text-blue-600" />
          </div>
          <div>
            <p className="text-2xl font-bold text-gray-900">{stats.staff}</p>
            <p className="text-sm text-gray-500">Staff</p>
          </div>
        </div>
        <div className="bg-white rounded-lg shadow-sm p-4 flex items-center gap-3">
          <div className="p-2 bg-green-100 rounded-lg">
            <ShoppingBag className="w-6 h-6 text-green-600" />
          </div>
          <div>
            <p className="text-2xl font-bold text-gray-900">{stats.customers}</p>
            <p className="text-sm text-gray-500">Customers</p>
          </div>
        </div>
        <div className="bg-white rounded-lg shadow-sm p-4 flex items-center gap-3">
          <div className="p-2 bg-orange-100 rounded-lg">
            <UserPlus className="w-6 h-6 text-orange-600" />
          </div>
          <div>
            <p className="text-2xl font-bold text-gray-900">{stats.new_users_last_30_days}</p>
            <p className="text-sm text-gray-500">New (30d)</p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-lg shadow-sm">
        <div className="border-b">
          <nav className="flex">
            {TABS.map(tab => {
              const Icon = tab.icon;
              const count = tab.id === 'admin' ? adminCount : customerCount;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-6 py-4 text-sm font-medium border-b-2 transition-colors ${
                    activeTab === tab.id
                      ? 'border-blue-500 text-blue-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {tab.label}
                  <span className={`ml-1 px-2 py-0.5 rounded-full text-xs font-semibold ${
                    activeTab === tab.id ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-600'
                  }`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Search */}
        <div className="p-4 border-b">
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
            <input
              type="text"
              placeholder={`Search ${activeTab === 'admin' ? 'admin users' : 'customers'}...`}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="input pl-9 w-full"
            />
          </div>
        </div>

        {/* Table */}
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <LoadingSpinner size="large" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">User</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Contact</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Role</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Joined</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {users.map((user) => (
                  <tr key={user.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center mr-3 ${
                          user.role === 'admin' ? 'bg-purple-100' :
                          user.role === 'staff' ? 'bg-blue-100' : 'bg-green-100'
                        }`}>
                          <span className={`font-medium text-sm ${
                            user.role === 'admin' ? 'text-purple-600' :
                            user.role === 'staff' ? 'text-blue-600' : 'text-green-600'
                          }`}>
                            {user.name.charAt(0).toUpperCase()}
                          </span>
                        </div>
                        <div>
                          <div className="text-sm font-medium text-gray-900">{user.name}</div>
                          <div className="text-xs text-gray-400">ID: {user.user_id}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                      {user.email && (
                        <div className="flex items-center mb-1">
                          <Mail className="w-3.5 h-3.5 mr-1.5 text-gray-400" />
                          {user.email}
                        </div>
                      )}
                      {user.phone && (
                        <div className="flex items-center">
                          <Phone className="w-3.5 h-3.5 mr-1.5 text-gray-400" />
                          {user.phone}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <RoleBadge role={user.role} />
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {formatDate(user.created_at)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <div className="inline-flex items-center gap-3">
                        <button onClick={() => openEditModal(user)} className="text-indigo-600 hover:text-indigo-900" title="Edit user">
                          <Edit className="w-4 h-4" />
                        </button>
                        {isSuperAdmin && user.role === 'admin' && user.id !== currentUser.id && (
                          <button
                            onClick={() => setPermissionsTarget(user)}
                            className="text-purple-600 hover:text-purple-900"
                            title="Manage permissions"
                          >
                            <Key className="w-4 h-4" />
                          </button>
                        )}
                        {user.role === 'customer' && (
                          <button
                            onClick={() => setResetPasswordTarget(user)}
                            className="text-orange-600 hover:text-orange-900"
                            title="Reset password"
                          >
                            <Lock className="w-4 h-4" />
                          </button>
                        )}
                        <button onClick={() => handleDeleteUser(user.id)} className="text-red-600 hover:text-red-900" title="Delete user">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {users.length === 0 && (
              <div className="text-center py-12">
                {activeTab === 'admin'
                  ? <Shield className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                  : <ShoppingBag className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                }
                <p className="text-gray-500">
                  No {activeTab === 'admin' ? 'admin users' : 'customers'} found
                </p>
              </div>
            )}
          </div>
        )}

        {/* Pagination */}
        {pagination.total > pagination.limit && (
          <div className="flex items-center justify-between px-6 py-4 border-t">
            <div className="text-sm text-gray-500">
              Showing {((pagination.page - 1) * pagination.limit) + 1}–
              {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total}
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setPagination(prev => ({ ...prev, page: prev.page - 1 }))}
                disabled={pagination.page === 1}
                className="btn-outline disabled:opacity-50"
              >
                Previous
              </button>
              <button
                onClick={() => setPagination(prev => ({ ...prev, page: prev.page + 1 }))}
                disabled={pagination.page * pagination.limit >= pagination.total}
                className="btn-outline disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Add/Edit Modal */}
      {(showAddModal || showEditModal) && (
        <UserModal
          onClose={() => { setShowAddModal(false); setShowEditModal(false); resetForm(); }}
          onSubmit={showAddModal ? handleAddUser : handleEditUser}
          formData={formData}
          setFormData={setFormData}
          isEdit={showEditModal}
          tabRoles={currentTab.roles}
        />
      )}

      {/* Reset Password Modal */}
      {resetPasswordTarget && (
        <ResetPasswordModal
          user={resetPasswordTarget}
          onClose={() => setResetPasswordTarget(null)}
        />
      )}

      {/* Permissions Modal */}
      {permissionsTarget && (
        <PermissionsModal
          user={permissionsTarget}
          onClose={() => setPermissionsTarget(null)}
          onSaved={(updated) => {
            setUsers(prev => prev.map(u => u.id === updated.id ? { ...u, permissions: updated.permissions } : u));
            setPermissionsTarget(null);
          }}
        />
      )}
    </div>
  );
};

const UserModal = ({ onClose, onSubmit, formData, setFormData, isEdit, tabRoles }) => {
  const isCustomer = tabRoles.includes('customer');

  const roleOptions = isCustomer
    ? [{ value: 'customer', label: 'Customer' }]
    : [
        { value: 'staff', label: 'Staff' },
        { value: 'admin', label: 'Admin' }
      ];

  const handleStaffIdChange = (e) => {
    const val = e.target.value;
    setFormData(prev => ({
      ...prev,
      user_id: val,
      password: prev.password === prev.user_id || prev.password === '' ? val : prev.password
    }));
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg max-w-md w-full">
        <div className="p-6">
          <h2 className="text-xl font-bold text-gray-900 mb-6">
            {isEdit ? 'Edit User' : `Add ${isCustomer ? 'Customer' : 'Admin User'}`}
          </h2>

          <form onSubmit={onSubmit} className="space-y-4">

            {/* Staff ID — only when adding a customer */}
            {!isEdit && isCustomer && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Staff ID <span className="text-gray-400 font-normal">(e.g. 1953)</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. 1953"
                  value={formData.user_id}
                  onChange={handleStaffIdChange}
                  className="input w-full font-mono"
                />
                <p className="text-xs text-gray-400 mt-1">Leave blank to auto-generate an ID.</p>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Name *</label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="input w-full"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Email {isCustomer ? <span className="text-gray-400 font-normal">(optional)</span> : '*'}
              </label>
              <input
                type="email"
                required={!isCustomer}
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="input w-full"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Phone</label>
              <input
                type="tel"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="input w-full"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Role *</label>
              <select
                required
                value={formData.role}
                onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                className="input w-full"
              >
                {roleOptions.map(opt => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>

            {/* Password — only when creating (not editing) */}
            {!isEdit && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Password *</label>
                <input
                  type="text"
                  required
                  placeholder={isCustomer && formData.user_id ? `Defaults to "${formData.user_id}"` : 'Enter password'}
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="input w-full font-mono"
                />
                {isCustomer && formData.user_id && formData.password === formData.user_id && (
                  <p className="text-xs text-blue-500 mt-1">Password matches Staff ID.</p>
                )}
              </div>
            )}

            <div className="flex justify-end gap-3 pt-4">
              <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
              <button type="submit" className="btn-primary">
                {isEdit ? 'Update User' : 'Add User'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

const ResetPasswordModal = ({ user, onClose }) => {
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!newPassword.trim()) return;
    setSaving(true);
    try {
      await usersAPI.resetPassword(user.id, newPassword);
      toast.success(`Password reset for ${user.name}`);
      onClose();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to reset password');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg max-w-sm w-full">
        <div className="p-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-orange-100 rounded-lg">
              <Lock className="w-5 h-5 text-orange-600" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">Reset Password</h2>
              <p className="text-sm text-gray-500">{user.name} &middot; ID: {user.user_id}</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">New Password *</label>
              <input
                type="text"
                required
                autoFocus
                placeholder="Enter new password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="input w-full font-mono"
              />
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
              <button type="submit" disabled={saving || !newPassword.trim()} className="btn-primary disabled:opacity-50">
                {saving ? 'Resetting…' : 'Reset Password'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

const PermissionsModal = ({ user, onClose, onSaved }) => {
  const isFullAccess = user.permissions === null || user.permissions === undefined;
  const [fullAccess, setFullAccess] = useState(isFullAccess);
  const [perms, setPerms] = useState(() => {
    if (isFullAccess) return { orders: { read: true, write: true, delete: true } };
    return {
      orders: {
        read: !!(user.permissions?.orders?.read),
        write: !!(user.permissions?.orders?.write),
        delete: !!(user.permissions?.orders?.delete)
      }
    };
  });
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = fullAccess ? null : perms;
      const res = await usersAPI.updateUserPermissions(user.id, payload);
      toast.success('Permissions updated');
      onSaved(res.data.user);
    } catch (error) {
      toast.error(error.response?.data?.error || 'Failed to update permissions');
    } finally {
      setSaving(false);
    }
  };

  const toggle = (resource, action) => {
    setPerms(prev => ({
      ...prev,
      [resource]: { ...prev[resource], [action]: !prev[resource][action] }
    }));
  };

  const ACTIONS = [
    { key: 'read', label: 'Read', description: 'View orders' },
    { key: 'write', label: 'Edit', description: 'Update order status' },
    { key: 'delete', label: 'Delete', description: 'Delete orders permanently' }
  ];

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg max-w-md w-full">
        <div className="p-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-purple-100 rounded-lg">
              <Key className="w-5 h-5 text-purple-600" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">Manage Permissions</h2>
              <p className="text-sm text-gray-500">{user.name}</p>
            </div>
          </div>

          {/* Full access toggle */}
          <div className="mb-5 p-4 bg-purple-50 rounded-lg border border-purple-100">
            <label className="flex items-center justify-between cursor-pointer">
              <div>
                <p className="font-medium text-gray-900">Full Access (Super Admin)</p>
                <p className="text-xs text-gray-500 mt-0.5">All permissions, including assigning permissions to others</p>
              </div>
              <input
                type="checkbox"
                checked={fullAccess}
                onChange={e => setFullAccess(e.target.checked)}
                className="w-4 h-4 accent-purple-600"
              />
            </label>
          </div>

          {/* Granular permissions */}
          {!fullAccess && (
            <div>
              <p className="text-sm font-semibold text-gray-700 mb-3 uppercase tracking-wide">Orders</p>
              <div className="space-y-3">
                {ACTIONS.map(({ key, label, description }) => (
                  <label key={key} className="flex items-center justify-between cursor-pointer p-3 rounded-lg border hover:bg-gray-50">
                    <div>
                      <p className="text-sm font-medium text-gray-900">{label}</p>
                      <p className="text-xs text-gray-500">{description}</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={perms.orders[key]}
                      onChange={() => toggle('orders', key)}
                      className="w-4 h-4 accent-purple-600"
                    />
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-3 mt-6">
            <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
            <button onClick={handleSave} disabled={saving} className="btn-primary disabled:opacity-50">
              {saving ? 'Saving…' : 'Save Permissions'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default UsersPage;
