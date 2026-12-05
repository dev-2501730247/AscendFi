import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  Target,
  Users,
  Wallet,
} from 'lucide-react';
import { adminApi } from '../api/admin';
import { getApiError } from '../api/client';
import { Avatar } from '../components/Avatar';
import { RoleBadge } from '../components/Badges';
import { EmptyState, ErrorState } from '../components/States';
import { PageHeader } from '../components/PageHeader';
import { StatCard } from '../components/StatCard';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { formatDate } from '../utils/format';

const roleOptions = [
  { value: '', label: 'All roles' },
  { value: 'user', label: 'Users' },
  { value: 'admin', label: 'Admins' },
];

const AdminSkeleton = () => (
  <div className="admin-skeleton" aria-hidden="true">
    <div className="summary-grid summary-grid--four">
      {[1, 2, 3, 4].map((item) => (
        <div className="skeleton skeleton--stat" key={item} />
      ))}
    </div>
    <div className="skeleton skeleton--table" />
  </div>
);

export const AdminPage = () => {
  useDocumentTitle('Admin');
  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState('');
  const [users, setUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(true);
  const [usersError, setUsersError] = useState('');
  const [role, setRole] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });

  const loadStats = useCallback(async () => {
    setStatsLoading(true);
    setStatsError('');
    try {
      const data = await adminApi.stats();
      setStats(data);
    } catch (error) {
      setStatsError(getApiError(error, 'Could not load platform statistics.'));
    } finally {
      setStatsLoading(false);
    }
  }, []);

  const loadUsers = useCallback(async () => {
    setUsersLoading(true);
    setUsersError('');
    try {
      const result = await adminApi.users({
        page,
        limit: 10,
        ...(role ? { role } : {}),
      });
      setUsers(result.data || []);
      setPagination(result.pagination);
    } catch (error) {
      setUsersError(getApiError(error, 'Could not load the user directory.'));
    } finally {
      setUsersLoading(false);
    }
  }, [page, role]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const changeRole = (nextRole) => {
    setRole(nextRole);
    setPage(1);
  };

  return (
    <div className="page admin-page">
      <PageHeader
        title="Administration"
        subtitle="A high-level view of AscendFi activity and the people using it."
      />

      {statsError ? (
        <ErrorState message={statsError} onRetry={loadStats} />
      ) : statsLoading ? (
        <AdminSkeleton />
      ) : (
        <>
          <section className="summary-grid summary-grid--four" aria-label="Platform statistics">
            <StatCard
              label="Total users"
              displayValue={stats?.totalUsers ?? 0}
              tone="neutral"
              icon={Users}
              detail="Registered accounts"
            />
            <StatCard
              label="Transactions"
              displayValue={stats?.totalTransactions ?? 0}
              tone="income"
              icon={ArrowLeftRight}
              detail="Platform entries"
            />
            <StatCard
              label="Budgets created"
              displayValue={stats?.totalBudgets ?? 0}
              tone="neutral"
              icon={Target}
              detail="Monthly limits"
            />
            <StatCard
              label="Platform net"
              value={stats?.netBalance || 0}
              tone="balance"
              icon={Wallet}
              detail="All-time income minus expenses"
            />
          </section>

          <section className="card panel panel--table">
            <header className="section-header admin-users-header">
              <div>
                <h2>User directory</h2>
                <p>Non-sensitive account details only</p>
              </div>
              <label className="inline-select">
                <span>Role</span>
                <select value={role} onChange={(event) => changeRole(event.target.value)}>
                  {roleOptions.map((option) => (
                    <option key={option.value || 'all'} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
            </header>

            {usersError ? (
              <ErrorState message={usersError} onRetry={loadUsers} />
            ) : usersLoading ? (
              <div className="table-skeleton" aria-hidden="true">
                {Array.from({ length: 5 }).map((_, index) => (
                  <div className="skeleton skeleton--row" key={index} />
                ))}
              </div>
            ) : users.length === 0 ? (
              <EmptyState
                icon={Users}
                title="No users match this filter"
                description="Try a different role filter."
              />
            ) : (
              <>
                <div className="table-wrap">
                  <table className="data-table">
                    <caption className="sr-only">AscendFi user directory</caption>
                    <thead>
                      <tr>
                        <th scope="col">User</th>
                        <th scope="col">Email</th>
                        <th scope="col">Role</th>
                        <th scope="col">Joined</th>
                      </tr>
                    </thead>
                    <tbody>
                      {users.map((item) => (
                        <tr key={item.id}>
                          <td>
                            <span className="user-cell">
                              <Avatar name={item.name} size="sm" />
                              <span className="table-primary">{item.name}</span>
                            </span>
                          </td>
                          <td>{item.email}</td>
                          <td>
                            <RoleBadge role={item.role} />
                          </td>
                          <td className="nowrap">{formatDate(item.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <footer className="table-footer">
                  <p>
                    {pagination.total} {pagination.total === 1 ? 'account' : 'accounts'}
                  </p>
                  <div className="pagination">
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => setPage((current) => current - 1)}
                      disabled={pagination.page <= 1}
                      aria-label="Previous page"
                    >
                      <ChevronLeft size={17} aria-hidden="true" />
                    </button>
                    <span>
                      Page {pagination.page} of {Math.max(pagination.pages, 1)}
                    </span>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => setPage((current) => current + 1)}
                      disabled={pagination.page >= pagination.pages}
                      aria-label="Next page"
                    >
                      <ChevronRight size={17} aria-hidden="true" />
                    </button>
                  </div>
                </footer>
              </>
            )}
          </section>
        </>
      )}
    </div>
  );
};
