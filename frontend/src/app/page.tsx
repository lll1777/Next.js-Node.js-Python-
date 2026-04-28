import Link from 'next/link';
import { Stethoscope, MessageSquare, FileText, Pill, Shield, Clock, Star } from 'lucide-react';

export default function Home() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 to-white">
      <header className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-primary-600 rounded-lg flex items-center justify-center">
                <Stethoscope className="text-white" size={24} />
              </div>
              <span className="text-xl font-bold text-gray-900">智慧医疗</span>
            </div>
            <div className="flex items-center space-x-4">
              <Link href="/login" className="text-gray-600 hover:text-gray-900 font-medium">
                登录
              </Link>
              <Link href="/register" className="btn-primary">
                注册
              </Link>
            </div>
          </div>
        </div>
      </header>
      
      <main>
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
          <div className="text-center">
            <h1 className="text-5xl font-bold text-gray-900 mb-6">
              专业的<span className="text-primary-600">在线医疗问诊</span>服务
            </h1>
            <p className="text-xl text-gray-600 mb-8 max-w-3xl mx-auto">
              足不出户，享受优质医疗服务。图文问诊、在线处方、药品配送，一站式解决您的健康需求。
            </p>
            <div className="flex justify-center space-x-4">
              <Link href="/register" className="btn-primary text-lg px-8 py-3">
                立即注册
              </Link>
              <Link href="/login" className="btn-secondary text-lg px-8 py-3">
                了解更多
              </Link>
            </div>
          </div>
        </section>
        
        <section className="bg-white py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-16">
              <h2 className="text-3xl font-bold text-gray-900 mb-4">我们的服务</h2>
              <p className="text-lg text-gray-600">全方位的在线医疗健康服务</p>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
              {[
                {
                  icon: <MessageSquare size={32} />,
                  title: '图文问诊',
                  description: '在线咨询专业医生，获取专业建议和诊断',
                },
                {
                  icon: <FileText size={32} />,
                  title: '电子病历',
                  description: '完整记录您的就诊历史，随时查看',
                },
                {
                  icon: <Pill size={32} />,
                  title: '在线处方',
                  description: '医生在线开具处方，药师审核后配药',
                },
                {
                  icon: <Shield size={32} />,
                  title: '安全保障',
                  description: '严格的隐私保护和医疗安全措施',
                },
              ].map((feature, index) => (
                <div key={index} className="card p-6 hover:shadow-md transition-shadow">
                  <div className="w-16 h-16 bg-primary-100 rounded-xl flex items-center justify-center text-primary-600 mb-4">
                    {feature.icon}
                  </div>
                  <h3 className="text-xl font-semibold text-gray-900 mb-2">{feature.title}</h3>
                  <p className="text-gray-600">{feature.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
        
        <section className="py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-center">
              {[
                { value: '1000+', label: '专业医生', icon: <Stethoscope size={24} /> },
                { value: '24/7', label: '全天服务', icon: <Clock size={24} /> },
                { value: '99.9%', label: '患者满意', icon: <Star size={24} /> },
              ].map((stat, index) => (
                <div key={index} className="card p-8">
                  <div className="text-primary-600 flex justify-center mb-4">{stat.icon}</div>
                  <div className="text-4xl font-bold text-gray-900 mb-2">{stat.value}</div>
                  <div className="text-lg text-gray-600">{stat.label}</div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>
      
      <footer className="bg-gray-900 text-white py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <div className="flex items-center justify-center space-x-3 mb-4">
              <div className="w-10 h-10 bg-primary-600 rounded-lg flex items-center justify-center">
                <Stethoscope className="text-white" size={24} />
              </div>
              <span className="text-xl font-bold">智慧医疗</span>
            </div>
            <p className="text-gray-400 mb-4">专业、安全、便捷的在线医疗服务平台</p>
            <p className="text-gray-500 text-sm">© 2024 智慧医疗. 保留所有权利.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
