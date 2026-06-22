import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { API_BASE_URL } from '@/config/constants';

const Login = () => {
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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
    if (!email || !password) {
      setError('请填写邮箱和密码');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (data.success && data.data?.token) {
        login(data.data.token);
        toast.success('登录成功', { description: `欢迎回来，${data.data.user?.name || ''}` });
        navigate('/', { replace: true });
      } else {
        setError(data.message || data.error?.message || '邮箱或密码错误');
      }
    } catch {
      setError('网络错误，请稍后重试');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center px-4 py-8"
      style={{
        background:
          'radial-gradient(circle at top, rgba(111,143,114,0.18), transparent 30%), linear-gradient(180deg, #F7F3EA 0%, #F1ECE2 100%)',
      }}
    >
      <div className="w-full max-w-5xl grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <div
          className="hidden lg:flex rounded-3xl border p-10 flex-col justify-between"
          style={{ background: 'rgba(255,255,255,0.78)', borderColor: '#E5DED2', backdropFilter: 'blur(14px)' }}
        >
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium mb-6" style={{ background: 'rgba(111,143,114,0.12)', color: '#4F6F52' }}>
              Smart Nutrition Console
            </div>
            <h1 className="text-4xl font-bold leading-tight" style={{ color: '#263238' }}>
              更快录入食品，
              <br />
              自动完成热量计算。
            </h1>
            <p className="mt-5 text-base leading-7 max-w-lg" style={{ color: '#6B7280' }}>
              登录后即可按食品名称自动补全营养成分，系统会智能估算每 100g 营养值并直接计算能量，减少手动输入。
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3">
            {[
              ['自动识别', '食物名称触发智能估算'],
              ['实时计算', '自动换算 kcal 热量'],
              ['稳定登录', '修复登录态校验与接口地址'],
            ].map(([title, desc]) => (
              <div key={title} className="rounded-2xl border p-4" style={{ background: 'rgba(247,243,234,0.8)', borderColor: '#E5DED2' }}>
                <div className="text-sm font-semibold" style={{ color: '#263238' }}>{title}</div>
                <div className="text-xs mt-2 leading-5" style={{ color: '#6B7280' }}>{desc}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="w-full max-w-md lg:max-w-none lg:justify-self-end">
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
        <div className="rounded-3xl border p-8 shadow-2xl" style={{ background: 'rgba(255,255,255,0.92)', borderColor: '#E5DED2', backdropFilter: 'blur(14px)' }}>
          <h1 className="text-2xl font-bold mb-1" style={{ color: '#263238' }}>用户登录</h1>
          <p className="text-sm mb-6" style={{ color: '#6B7280' }}>登录后可直接使用智能营养估算与热量自动计算。</p>

          {error && (
            <div className="mb-4 px-4 py-3 rounded-lg text-sm" style={{ background: 'rgba(200,92,92,0.1)', border: '1px solid rgba(200,92,92,0.3)', color: '#C85C5C' }}>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium uppercase tracking-wider mb-1.5" style={{ color: '#6B7280' }}>邮箱地址</label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="your@email.com"
                autoComplete="email"
                className="w-full rounded-lg px-3 py-2.5 text-sm outline-none transition-all duration-200"
                style={{ background: '#F7F3EA', border: '1px solid #E5DED2', color: '#263238' }}
                onFocus={e => (e.target.style.borderColor = '#6F8F72')}
                onBlur={e => (e.target.style.borderColor = '#E5DED2')}
              />
            </div>
            <div>
              <label className="block text-xs font-medium uppercase tracking-wider mb-1.5" style={{ color: '#6B7280' }}>密码</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  className="w-full rounded-lg px-3 py-2.5 pr-20 text-sm outline-none transition-all duration-200"
                  style={{ background: '#F7F3EA', border: '1px solid #E5DED2', color: '#263238' }}
                  onFocus={e => (e.target.style.borderColor = '#6F8F72')}
                  onBlur={e => (e.target.style.borderColor = '#E5DED2')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium"
                  style={{ color: '#6B7280' }}
                >
                  {showPassword ? '隐藏' : '显示'}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-lg font-semibold text-sm transition-all duration-200 hover:-translate-y-0.5 disabled:opacity-60 disabled:cursor-not-allowed"
              style={{ background: '#6F8F72', color: '#FFFFFF' }}
            >
              {loading ? '登录中...' : '登录'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm" style={{ color: '#6B7280' }}>
            还没有账号？{' '}
            <Link to="/signup" className="font-medium transition-colors" style={{ color: '#6F8F72' }}>
              立即注册
            </Link>
          </p>
        </div>

        <p className="mt-6 text-center text-xs font-mono" style={{ color: '#6B7280' }}>
          © 2026 天戈 黄 · 食品能量检测管理系统 v1.0.0
        </p>
      </div>
      </div>
    </div>
  );
};

export default Login;
