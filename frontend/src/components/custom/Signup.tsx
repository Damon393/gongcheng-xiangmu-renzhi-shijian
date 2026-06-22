import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { API_BASE_URL } from '@/config/constants';

const Signup = () => {
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isAuthenticated === true) {
      navigate('/', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!name || !email || !password || !confirmPassword) {
      setError('请填写所有必填字段');
      return;
    }
    if (password !== confirmPassword) {
      setError('两次输入的密码不一致');
      return;
    }
    if (password.length < 6) {
      setError('密码至少需要 6 个字符');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password, confirmPassword }),
      });
      const data = await res.json();
      if (data.success && data.data?.token) {
        login(data.data.token);
        toast.success('注册成功', { description: `欢迎加入，${name}` });
        navigate('/', { replace: true });
      } else {
        setError(data.message || data.error?.message || '注册失败，请重试');
      }
    } catch {
      setError('网络错误，请稍后重试');
    } finally {
      setLoading(false);
    }
  };

  const inputStyle = {
    background: '#F7F3EA',
    border: '1px solid #E5DED2',
    color: '#263238',
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-8" style={{ background: '#F7F3EA' }}>
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="flex items-center justify-center gap-3 mb-8">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: '#6F8F72' }}>
            <svg className="w-6 h-6" style={{ color: '#FFFFFF' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 3H5a2 2 0 00-2 2v4m6-6h10a2 2 0 012 2v4M9 3v18m0 0h10a2 2 0 002-2V9M9 21H5a2 2 0 01-2-2V9m0 0h18" />
            </svg>
          </div>
          <div>
            <div className="font-bold text-xl" style={{ color: '#263238' }}>食品能量检测</div>
            <div className="text-xs font-mono tracking-widest uppercase" style={{ color: '#6F8F72' }}>Lab System</div>
          </div>
        </div>

        {/* Card */}
        <div className="rounded-xl border p-8" style={{ background: '#FFFFFF', borderColor: '#E5DED2' }}>
          <h1 className="text-2xl font-bold mb-1" style={{ color: '#263238' }}>创建账号</h1>
          <p className="text-sm mb-6" style={{ color: '#6B7280' }}>注册以开始使用食品能量管理系统</p>

          {error && (
            <div className="mb-4 px-4 py-3 rounded-lg text-sm" style={{ background: 'rgba(200,92,92,0.1)', border: '1px solid rgba(200,92,92,0.3)', color: '#C85C5C' }}>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium uppercase tracking-wider mb-1.5" style={{ color: '#6B7280' }}>姓名</label>
              <input
                type="text"
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="您的姓名"
                autoComplete="name"
                className="w-full rounded-lg px-3 py-2.5 text-sm outline-none transition-all duration-200"
                style={inputStyle}
                onFocus={e => (e.target.style.borderColor = '#6F8F72')}
                onBlur={e => (e.target.style.borderColor = '#E5DED2')}
              />
            </div>
            <div>
              <label className="block text-xs font-medium uppercase tracking-wider mb-1.5" style={{ color: '#6B7280' }}>邮箱地址</label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="your@email.com"
                autoComplete="email"
                className="w-full rounded-lg px-3 py-2.5 text-sm outline-none transition-all duration-200"
                style={inputStyle}
                onFocus={e => (e.target.style.borderColor = '#6F8F72')}
                onBlur={e => (e.target.style.borderColor = '#E5DED2')}
              />
            </div>
            <div>
              <label className="block text-xs font-medium uppercase tracking-wider mb-1.5" style={{ color: '#6B7280' }}>密码</label>
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="至少 6 个字符"
                autoComplete="new-password"
                className="w-full rounded-lg px-3 py-2.5 text-sm outline-none transition-all duration-200"
                style={inputStyle}
                onFocus={e => (e.target.style.borderColor = '#6F8F72')}
                onBlur={e => (e.target.style.borderColor = '#E5DED2')}
              />
            </div>
            <div>
              <label className="block text-xs font-medium uppercase tracking-wider mb-1.5" style={{ color: '#6B7280' }}>确认密码</label>
              <input
                type="password"
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                placeholder="再次输入密码"
                autoComplete="new-password"
                className="w-full rounded-lg px-3 py-2.5 text-sm outline-none transition-all duration-200"
                style={inputStyle}
                onFocus={e => (e.target.style.borderColor = '#6F8F72')}
                onBlur={e => (e.target.style.borderColor = '#E5DED2')}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-lg font-semibold text-sm transition-all duration-200 hover:-translate-y-0.5 disabled:opacity-60 disabled:cursor-not-allowed"
              style={{ background: '#6F8F72', color: '#FFFFFF' }}
            >
              {loading ? '注册中...' : '创建账号'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm" style={{ color: '#6B7280' }}>
            已有账号？{' '}
            <Link to="/login" className="font-medium transition-colors" style={{ color: '#6F8F72' }}>
              立即登录
            </Link>
          </p>
        </div>

        <p className="mt-6 text-center text-xs font-mono" style={{ color: '#6B7280' }}>
          © 2026 天戈 黄 · 食品能量检测管理系统 v1.0.0
        </p>
      </div>
    </div>
  );
};

export default Signup;
