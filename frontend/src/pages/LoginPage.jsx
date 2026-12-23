import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, Building2, ShieldCheck, ShieldAlert, Siren, ArrowRight } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AppShell } from '../components/Layout';
import { AP_DISTRICTS } from '../data/departments';
import { getDeptShortName } from '../data/i18n';

const LABELS = {
  en: {
    citizenTab: 'Citizen Login',
    officerTab: 'Officer Login',
    adminTab: 'Super Admin Login',
    citizenHeading: 'Citizen Portal Login',
    citizenSub: 'Sign in or create a citizen account to file grievances, track status & view the area map.',
    officerHeading: 'Department Officer Login',
    officerSub: 'Dedicated login for officers across all 15 Andhra Pradesh government departments.',
    adminHeading: 'Super Admin Login',
    adminSub: 'Restricted access for authorized Super Administrators and Emergency Response Coordinators.',
    officerCode: 'Employee / Officer Code',
    adminId: 'Super Admin ID / Email',
    selectDept: 'Select Department (15)',
    adminPortal: 'Select Admin Console',
    superAdminOpt: 'Super Admin Dashboard (All 15 Depts)',
    emergencyOpt: 'Emergency Response Console (112 Ops)',
    signInCitizen: 'Sign In as Citizen',
    signInOfficer: 'Sign In as Officer',
    signInAdmin: 'Sign In as Super Admin',
    createCitizen: 'Create New Citizen Account',
    haveAccount: 'Already have an account?',
    backToLogin: 'Back to Citizen Login',
  },
  te: {
    citizenTab: 'పౌరుల లాగిన్',
    officerTab: 'అధికారి లాగిన్',
    adminTab: 'సూపర్ అడ్మిన్ లాగిన్',
    citizenHeading: 'పౌర పోర్టల్ లాగిన్',
    citizenSub: 'ఫిర్యాదులు నమోదు చేయడానికి, స్థితిని ట్రాక్ చేయడానికి & ప్రాంత మ్యాప్ చూడటానికి లాగిన్ చేయండి.',
    officerHeading: 'శాఖాధికారి లాగిన్',
    officerSub: 'అన్ని 15 ఆంధ్రప్రదేశ్ ప్రభుత్వ శాఖల అధికారులకు ప్రత్యేక లాగిన్.',
    adminHeading: 'సూపర్ అడ్మిన్ లాగిన్',
    adminSub: 'సూపర్ అడ్మిన్ మరియు అత్యవసర సమన్వయ అధికారుల కోసం పరిమిత యాక్సెస్.',
    officerCode: 'ఉద్యోగి / అధికారి కోడ్',
    adminId: 'సూపర్ అడ్మిన్ ఐడి / ఇమెయిల్',
    selectDept: 'శాఖను ఎంచుకోండి (15)',
    adminPortal: 'అడ్మిన్ కన్సోల్ ఎంచుకోండి',
    superAdminOpt: 'సూపర్ అడ్మిన్ డ్యాష్‌బోర్డ్ (15 శాఖలు)',
    emergencyOpt: 'అత్యవసర ప్రతిస్పందన కన్సోల్ (112 Ops)',
    signInCitizen: 'పౌరుడిగా లాగిన్ చేయండి',
    signInOfficer: 'అధికారిగా లాగిన్ చేయండి',
    signInAdmin: 'సూపర్ అడ్మిన్‌గా లాగిన్ చేయండి',
    createCitizen: 'కొత్త పౌర ఖాతా సృష్టించండి',
    haveAccount: 'ఇప్పటికే ఖాతా ఉందా?',
    backToLogin: 'పౌరుల లాగిన్‌కు తిరిగి వెళ్ళండి',
  },
  hi: {
    citizenTab: 'नागरिक लॉगिन',
    officerTab: 'अधिकारी लॉगिन',
    adminTab: 'सुपर एडमिन लॉगिन',
    citizenHeading: 'नागरिक पोर्टल लॉगिन',
    citizenSub: 'शिकायत दर्ज करने, स्थिति ट्रैक करने और क्षेत्र मानचित्र देखने के लिए साइन इन करें।',
    officerHeading: 'विभागीय अधिकारी लॉगिन',
    officerSub: 'सभी 15 आंध्र प्रदेश सरकारी विभागों के अधिकारियों के लिए अलग लॉगिन।',
    adminHeading: 'सुपर एडमिन लॉगिन',
    adminSub: 'अधिकृत सुपर एडमिन और आपातकालीन समन्वयकों के लिए सीमित प्रवेश।',
    officerCode: 'कर्मचारी / अधिकारी कोड',
    adminId: 'सुपर एडमिन आईडी / ईमेल',
    selectDept: 'विभाग चुनें (15)',
    adminPortal: 'एडमिन कंसोल चुनें',
    superAdminOpt: 'सुपर एडमिन डैशबोर्ड (सभी 15 विभाग)',
    emergencyOpt: 'आपातकालीन प्रतिक्रिया कंसोल (112 Ops)',
    signInCitizen: 'नागरिक के रूप में लॉगिन करें',
    signInOfficer: 'अधिकारी के रूप में लॉगिन करें',
    signInAdmin: 'सुपर एडमिन के रूप में लॉगिन करें',
    createCitizen: 'नया नागरिक खाता बनाएं',
    haveAccount: 'पहले से खाता है?',
    backToLogin: 'नागरिक लॉगिन पर वापस जाएं',
  },
};

export function LoginPage() {
  const { t, language, departments, loginAsDemo, loginCitizen, registerCitizen } = useApp();
  const L = LABELS[language] || LABELS.en;
  const navigate = useNavigate();

  // Separate login portal: 'citizen' | 'officer' | 'admin'
  const [portal, setPortal] = useState('citizen');
  const [citizenMode, setCitizenMode] = useState('login'); // 'login' | 'register'

  // Citizen state
  const [citizenLogin, setCitizenLogin] = useState({ email: '', password: '' });
  const [loginError, setLoginError] = useState('');
  const [citizenReg, setCitizenReg] = useState({ name: '', email: '', phone: '', district: 'Visakhapatnam', password: '' });

  // Officer state
  const [selectedDept, setSelectedDept] = useState('maud');
  const [officerCreds, setOfficerCreds] = useState({ code: '', password: '' });

  // Admin state
  const [adminRole, setAdminRole] = useState('super_admin'); // 'super_admin' | 'emergency_coordinator'
  const [adminDeptScope, setAdminDeptScope] = useState('maud');
  const [adminCreds, setAdminCreds] = useState({ id: '', password: '' });

  const handleCitizenLogin = (e) => {
    e.preventDefault();
    setLoginError('');
    const result = loginCitizen({
      email: citizenLogin.email,
      password: citizenLogin.password,
    });
    if (!result.ok) {
      setLoginError(result.error);
      return;
    }
    navigate('/intro');
  };

  const handleCitizenRegister = (e) => {
    e.preventDefault();
    if (!citizenReg.name.trim() || !citizenReg.email.trim()) return;
    registerCitizen({
      name: citizenReg.name.trim(),
      email: citizenReg.email.trim(),
      phone: citizenReg.phone.trim(),
      district: citizenReg.district,
    });
    navigate('/intro');
  };

  const handleOfficerLogin = (e) => {
    e.preventDefault();
    loginAsDemo('officer', selectedDept);
    navigate('/intro');
  };

  const handleAdminLogin = (e) => {
    e.preventDefault();
    loginAsDemo(adminRole, adminDeptScope);
    navigate('/intro');
  };

  return (
    <AppShell>
      <div className="max-w-4xl mx-auto py-4 space-y-5">
        {/* Step Progress Indicator */}
        <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-semibold">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0B1F3A] text-white">
            {t.step1}
          </span>
          <span className="text-slate-300">→</span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-500 border border-slate-200">
            {t.step2}
          </span>
          <span className="text-slate-300">→</span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-500 border border-slate-200">
            {t.step3}
          </span>
        </div>

        {/* 3 Separate Role Login Selector Cards */}
        <div className="grid sm:grid-cols-3 gap-3">
          <PortalTab
            active={portal === 'citizen'}
            onClick={() => setPortal('citizen')}
            icon={User}
            title={L.citizenTab}
            color="blue"
          />
          <PortalTab
            active={portal === 'officer'}
            onClick={() => setPortal('officer')}
            icon={Building2}
            title={L.officerTab}
            color="emerald"
          />
          <PortalTab
            active={portal === 'admin'}
            onClick={() => setPortal('admin')}
            icon={ShieldAlert}
            title={L.adminTab}
            color="navy"
          />
        </div>

        {/* Active Login Card */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          {portal === 'citizen' && (
            <>
              <div className="bg-blue-700 text-white p-6 flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  <User className="w-6 h-6" />
                </div>
                <div>
                  <h1 className="text-xl font-bold">{L.citizenHeading}</h1>
                  <p className="text-xs text-blue-100 mt-0.5">{L.citizenSub}</p>
                </div>
              </div>
              <div className="p-6 max-w-lg mx-auto">
                {citizenMode === 'login' ? (
                  <form onSubmit={handleCitizenLogin} className="space-y-4">
                    {loginError && (
                      <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg px-3 py-2 text-xs font-semibold">
                        {loginError}
                      </div>
                    )}
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">{t.emailLabel}</label>
                      <input
                        required
                        type="email"
                        value={citizenLogin.email}
                        onChange={(e) => setCitizenLogin({ ...citizenLogin, email: e.target.value })}
                        placeholder="citizen@example.com"
                        className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">{t.passwordLabel}</label>
                      <input
                        type="password"
                        value={citizenLogin.password}
                        onChange={(e) => setCitizenLogin({ ...citizenLogin, password: e.target.value })}
                        placeholder="••••••••"
                        className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <button type="submit" className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm transition cursor-pointer">
                      <span>{L.signInCitizen}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <div className="text-center pt-2 border-t border-slate-100 text-xs text-slate-600">
                      {t.newCitizenPrompt}{' '}
                      <button type="button" onClick={() => setCitizenMode('register')} className="text-blue-700 font-semibold hover:underline cursor-pointer">
                        {L.createCitizen}
                      </button>
                    </div>
                  </form>
                ) : (
                  <form onSubmit={handleCitizenRegister} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">{t.fullNameLabel} *</label>
                      <input
                        required
                        type="text"
                        value={citizenReg.name}
                        onChange={(e) => setCitizenReg({ ...citizenReg, name: e.target.value })}
                        placeholder="e.g. Sai Kiran"
                        className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                      />
                    </div>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">{t.emailLabel} *</label>
                        <input
                          required
                          type="email"
                          value={citizenReg.email}
                          onChange={(e) => setCitizenReg({ ...citizenReg, email: e.target.value })}
                          placeholder="citizen@example.com"
                          className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">{t.phoneLabel}</label>
                        <input
                          type="tel"
                          value={citizenReg.phone}
                          onChange={(e) => setCitizenReg({ ...citizenReg, phone: e.target.value })}
                          placeholder="+91 98765 00000"
                          className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                        />
                      </div>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">{t.passwordLabel}</label>
                        <input
                          type="password"
                          value={citizenReg.password}
                          onChange={(e) => setCitizenReg({ ...citizenReg, password: e.target.value })}
                          placeholder="••••••••"
                          className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">{t.districtLabel}</label>
                        <select
                          value={citizenReg.district}
                          onChange={(e) => setCitizenReg({ ...citizenReg, district: e.target.value })}
                          className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
                        >
                          {AP_DISTRICTS.map((d) => <option key={d} value={d}>{d}</option>)}
                        </select>
                      </div>
                    </div>
                    <button type="submit" className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm transition cursor-pointer">
                      <span>{t.createBtn}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <div className="text-center pt-2 border-t border-slate-100 text-xs text-slate-600">
                      {L.haveAccount}{' '}
                      <button type="button" onClick={() => setCitizenMode('login')} className="text-blue-700 font-semibold hover:underline cursor-pointer">
                        {L.backToLogin}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </>
          )}

          {portal === 'officer' && (
            <>
              <div className="bg-emerald-800 text-white p-6 flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  <Building2 className="w-6 h-6" />
                </div>
                <div>
                  <h1 className="text-xl font-bold">{L.officerHeading}</h1>
                  <p className="text-xs text-emerald-100 mt-0.5">{L.officerSub}</p>
                </div>
              </div>
              <form onSubmit={handleOfficerLogin} className="p-6 max-w-lg mx-auto space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{L.selectDept}</label>
                  <select
                    value={selectedDept}
                    onChange={(e) => setSelectedDept(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm bg-white font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.number}. {getDeptShortName(language, d.code, d.shortName)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{L.officerCode}</label>
                    <input
                      type="text"
                      value={officerCreds.code}
                      onChange={(e) => setOfficerCreds({ ...officerCreds, code: e.target.value })}
                      placeholder="e.g. MAUD-204"
                      className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{t.passwordLabel}</label>
                    <input
                      type="password"
                      value={officerCreds.password}
                      onChange={(e) => setOfficerCreds({ ...officerCreds, password: e.target.value })}
                      placeholder="••••••••"
                      className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>
                <button type="submit" className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white font-semibold text-sm transition cursor-pointer">
                  <span>{L.signInOfficer} ({getDeptShortName(language, selectedDept)})</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            </>
          )}

          {portal === 'admin' && (
            <>
              <div className="bg-[#0B1F3A] text-white p-6 flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div>
                  <h1 className="text-xl font-bold">{L.adminHeading}</h1>
                  <p className="text-xs text-slate-300 mt-0.5">{L.adminSub}</p>
                </div>
              </div>
              <form onSubmit={handleAdminLogin} className="p-6 max-w-lg mx-auto space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">{L.adminPortal}</label>
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setAdminRole('super_admin')}
                      className={`p-3 rounded-xl border text-left text-xs font-semibold transition cursor-pointer ${
                        adminRole === 'super_admin'
                          ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-400'
                      }`}
                    >
                      <ShieldCheck className="w-4 h-4 mb-1" />
                      <div>{L.superAdminOpt}</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setAdminRole('emergency_coordinator')}
                      className={`p-3 rounded-xl border text-left text-xs font-semibold transition cursor-pointer ${
                        adminRole === 'emergency_coordinator'
                          ? 'bg-red-700 text-white border-red-700'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-red-300'
                      }`}
                    >
                      <Siren className="w-4 h-4 mb-1" />
                      <div>{L.emergencyOpt}</div>
                    </button>
                  </div>
                </div>
                {adminRole === 'super_admin' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {language === 'te' ? 'సూపర్ అడ్మిన్ శాఖ పరిధి' : language === 'hi' ? 'सुपर एडमिन विभाग क्षेत्र' : 'Super Admin Department Scope'}
                    </label>
                    <select
                      value={adminDeptScope}
                      onChange={(e) => setAdminDeptScope(e.target.value)}
                      className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm bg-white font-medium focus:outline-none focus:ring-2 focus:ring-slate-500"
                    >
                      {departments.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.number}. {getDeptShortName(language, d.code, d.shortName)} Super Admin
                        </option>
                      ))}
                      <option value="ALL">
                        {language === 'te'
                          ? 'రాష్ట్ర సూపర్ అడ్మిన్ (అన్ని 15 శాఖలు)'
                          : language === 'hi'
                            ? 'राज्य सुपर एडमिन (सभी 15 विभाग)'
                            : 'State Super Admin (All 15 Departments)'}
                      </option>
                    </select>
                  </div>
                )}
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{L.adminId}</label>
                    <input
                      type="text"
                      value={adminCreds.id}
                      onChange={(e) => setAdminCreds({ ...adminCreds, id: e.target.value })}
                      placeholder="admin@civic.ai"
                      className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-slate-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">{t.passwordLabel}</label>
                    <input
                      type="password"
                      value={adminCreds.password}
                      onChange={(e) => setAdminCreds({ ...adminCreds, password: e.target.value })}
                      placeholder="••••••••"
                      className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-slate-500"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className={`w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg text-white font-semibold text-sm transition cursor-pointer ${
                    adminRole === 'emergency_coordinator' ? 'bg-red-700 hover:bg-red-600' : 'bg-[#0B1F3A] hover:bg-[#122E54]'
                  }`}
                >
                  <span>{L.signInAdmin}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </AppShell>
  );
}

function PortalTab({ active, onClick, icon: Icon, title, color }) {
  const activeStyle = {
    blue: 'bg-blue-700 text-white border-blue-700 shadow-sm',
    emerald: 'bg-emerald-800 text-white border-emerald-800 shadow-sm',
    navy: 'bg-[#0B1F3A] text-white border-[#0B1F3A] shadow-sm',
  }[color];

  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center justify-center gap-2.5 px-4 py-3.5 rounded-xl border text-sm font-bold transition cursor-pointer ${
        active ? activeStyle : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
      }`}
    >
      <Icon className="w-4 h-4 shrink-0" />
      <span>{title}</span>
    </button>
  );
}
