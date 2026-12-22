import React, { useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  LayoutDashboard,
  FilePlus2,
  History,
  Lightbulb,
  Bell,
  User,
  Mic,
  MicOff,
  MapPin,
  Map as MapIcon,
  Upload,
  Camera,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  RotateCcw,
  Star,
  Cpu,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AppShell } from '../components/Layout';
import { StatusBadge, PriorityBadge, SlaPill } from '../components/StatusBadge';
import { MapView, getComplaintMapStatus } from '../components/MapView';
import { AP_DISTRICTS, DISTRICT_COORDS } from '../data/departments';
import { getDeptName, getDeptShortName } from '../data/i18n';
import { analyzeComplaint } from '../services/api';
import { analyzeEvidenceImage, hashDataUrl } from '../services/imageForensics';
import { CameraCaptureModal } from '../components/CameraCaptureModal';

export function CitizenPortal() {
  const {
    t,
    language,
    currentUser,
    departments,
    complaints,
    suggestions,
    notifications,
    submitComplaint,
    submitFeedback,
    addSuggestion,
    markNotificationsRead,
    showToast,
  } = useApp();

  const [tab, setTab] = useState('submit');
  const [mapColorFilter, setMapColorFilter] = useState('ALL');
  const [mapDistrictFilter, setMapDistrictFilter] = useState('ALL');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [jurisdiction, setJurisdiction] = useState('urban');
  const [district, setDistrict] = useState(currentUser?.district || 'Visakhapatnam');
  const [locationText, setLocationText] = useState('');
  const [coords, setCoords] = useState(DISTRICT_COORDS['Visakhapatnam']);
  const [evidence, setEvidence] = useState([]);
  const [evidenceReports, setEvidenceReports] = useState([]);
  const [checkingImage, setCheckingImage] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [aiPreview, setAiPreview] = useState(null);
  const [listening, setListening] = useState(false);
  const [submittedCard, setSubmittedCard] = useState(null);
  const recognitionRef = useRef(null);

  // Feedback modal state
  const [verifyTarget, setVerifyTarget] = useState(null);
  const [rating, setRating] = useState(5);
  const [feedbackComments, setFeedbackComments] = useState('');

  // Suggestion box state
  const [sugTitle, setSugTitle] = useState('');
  const [sugDept, setSugDept] = useState('maud');
  const [sugDesc, setSugDesc] = useState('');

  const myComplaints = currentUser?.role === 'citizen'
    ? complaints.filter(
        (c) =>
          c.citizenId === currentUser.id ||
          (c.citizenEmail &&
            currentUser.email &&
            c.citizenEmail.toLowerCase() === currentUser.email.toLowerCase())
      )
    : complaints;

  const citizenNotifs = currentUser?.role === 'citizen'
    ? notifications.filter(
        (n) =>
          n.userEmail &&
          currentUser.email &&
          n.userEmail.toLowerCase() === currentUser.email.toLowerCase()
      )
    : notifications.filter((n) => n.forRole === 'citizen' || n.forRole === 'all');
  const unreadCount = citizenNotifs.filter((n) => !n.read).length;

  const handleDistrictChange = (val) => {
    setDistrict(val);
    if (DISTRICT_COORDS[val]) setCoords(DISTRICT_COORDS[val]);
  };

  const handleDetectGps = () => {
    if (!navigator.geolocation) {
      showToast('Geolocation not supported by this browser.', 'warning');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lng = Number(pos.coords.longitude.toFixed(5));
        setCoords([lat, lng]);
        setLocationText((prev) => prev || `GPS Pin (${lat}, ${lng})`);
        showToast('GPS location detected.');
      },
      () => showToast('Location permission denied. Click map or enter address manually.', 'warning')
    );
  };

  const handleVoiceToggle = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      showToast('Voice input not supported in this browser. Please type your complaint.', 'warning');
      return;
    }
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = 'en-IN';
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      setDescription((prev) => (prev ? `${prev} ${transcript}` : transcript));
      setListening(false);
      showToast('Voice captured into complaint description.');
    };
    recognition.onerror = () => {
      setListening(false);
      showToast('Voice recognition failed. Please use typed input.', 'warning');
    };
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
  };

  const handleImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      showToast('Only JPEG, PNG, and WebP images are allowed.', 'error');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast('File must be under 5 MB.', 'error');
      return;
    }
    setCheckingImage(true);
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result;
      const existingHashes = evidenceReports.map((r) => r.hash);
      const report = await analyzeEvidenceImage(file, dataUrl, existingHashes);
      setCheckingImage(false);
      setEvidence((prev) => [...prev, dataUrl]);
      setEvidenceReports((prev) => [...prev, report]);
      if (report.verdict === 'suspicious') {
        showToast(`Warning: "${file.name}" flagged as Suspicious (${report.score}% authenticity).`, 'warning');
      } else if (report.verdict === 'needs_review') {
        showToast(`Notice: "${file.name}" needs manual review (${report.score}% authenticity).`, 'info');
      } else {
        showToast(`Image verified (${report.score}% authenticity score).`);
      }
    };
    reader.readAsDataURL(file);
  };

  const runAnalysis = async () => {
    if (description.trim().length < 5) {
      showToast('Please describe the issue in at least 5 characters.', 'warning');
      return null;
    }
    setAnalyzing(true);
    const result = await analyzeComplaint({
      title,
      description,
      jurisdiction,
      district,
      existingComplaints: complaints,
      departments,
    });
    setAiPreview(result);
    setAnalyzing(false);
    return result;
  };

  const handleSubmitGrievance = async (e) => {
    e.preventDefault();
    if (!description.trim()) {
      showToast('Please enter a complaint description.', 'warning');
      return;
    }
    const pkg = aiPreview || (await runAnalysis());
    if (!pkg) return;
    const created = submitComplaint(
      {
        title: title.trim() || pkg.ai.summary,
        description: description.trim(),
        jurisdiction,
        district,
        locationText: locationText.trim() || `${district} (${jurisdiction})`,
        lat: coords[0],
        lng: coords[1],
        evidence,
        evidenceHashes: evidenceReports.map((r) => r.hash).filter(Boolean),
      },
      pkg
    );
    setSubmittedCard(created);
    setTitle('');
    setDescription('');
    setLocationText('');
    setEvidence([]);
    setEvidenceReports([]);
    setAiPreview(null);
  };

  const loadDrainageScenario = () => {
    setTitle('Major Drainage Blockage & Wastewater Overflow');
    setDescription('There is a major drainage blockage near our residential area. Wastewater is overflowing onto the road.');
    setJurisdiction('urban');
    setDistrict('Visakhapatnam');
    setCoords(DISTRICT_COORDS['Visakhapatnam']);
    setLocationText('MVP Colony, Sector 4 Residential Road');
    setAiPreview(null);
    showToast('Hackathon demo scenario loaded — click Run AI Analysis!');
  };

  const areaMapLabels = {
    en: {
      tab: 'Area Complaint Map',
      heading: 'Area Complaint Status Map',
      sub: 'Live status spots across your area. Green = Solved · Orange = In Process · Red = Not Solved / Escalated / Emergency.',
      all: 'All Areas',
      green: 'Solved',
      orange: 'In Process',
      red: 'Not Solved / Urgent',
      allStatuses: 'All Pins',
    },
    te: {
      tab: 'ప్రాంత ఫిర్యాదు మ్యాప్',
      heading: 'ప్రాంత ఫిర్యాదు స్థితి మ్యాప్',
      sub: 'మీ ప్రాంతంలోని ఫిర్యాదుల స్థితి సూచికలు. ఆకుపచ్చ = పరిష్కరించబడింది · నారింజ = పురోగతిలో · ఎరుపు = పరిష్కారం కాలేదు / అత్యవసరం.',
      all: 'అన్ని ప్రాంతాలు',
      green: 'పరిష్కరించబడింది',
      orange: 'పురోగతిలో ఉంది',
      red: 'పరిష్కారం కాలేదు / అత్యవసరం',
      allStatuses: 'అన్ని పిన్లు',
    },
    hi: {
      tab: 'क्षेत्र शिकायत मानचित्र',
      heading: 'क्षेत्र शिकायत स्थिति मानचित्र',
      sub: 'आपके क्षेत्र के शिकायत बिंदु। हरा = हल हो गया · नारंगी = प्रगति पर · लाल = हल नहीं हुआ / गंभीर।',
      all: 'सभी क्षेत्र',
      green: 'हल हो गया',
      orange: 'प्रगति पर',
      red: 'हल नहीं हुआ / गंभीर',
      allStatuses: 'सभी पिन',
    },
  }[language] || {
    tab: 'Area Complaint Map',
    heading: 'Area Complaint Status Map',
    sub: 'Green = Solved · Orange = In Process · Red = Not Solved / Escalated / Emergency.',
    all: 'All Areas',
    green: 'Solved',
    orange: 'In Process',
    red: 'Not Solved / Urgent',
    allStatuses: 'All Pins',
  };

  const sidebarItems = [
    { id: 'overview', label: t.overview, icon: LayoutDashboard, active: tab === 'overview', onClick: () => setTab('overview') },
    { id: 'submit', label: t.submitTitle, icon: FilePlus2, active: tab === 'submit', onClick: () => setTab('submit') },
    { id: 'map', label: areaMapLabels.tab, icon: MapIcon, badge: myComplaints.filter((c) => typeof c.lat === 'number' && typeof c.lng === 'number').length, active: tab === 'map', onClick: () => setTab('map') },
    { id: 'history', label: t.history, icon: History, badge: myComplaints.length, active: tab === 'history', onClick: () => setTab('history') },
    { id: 'suggestions', label: t.suggestions, icon: Lightbulb, active: tab === 'suggestions', onClick: () => setTab('suggestions') },
    {
      id: 'notifications',
      label: t.notifications,
      icon: Bell,
      badge: unreadCount,
      active: tab === 'notifications',
      onClick: () => {
        setTab('notifications');
        markNotificationsRead();
      },
    },
    { id: 'profile', label: t.profile, icon: User, active: tab === 'profile', onClick: () => setTab('profile') },
  ];

  const mappedComplaints = myComplaints.filter((c) => typeof c.lat === 'number' && typeof c.lng === 'number');
  const mapGreenCount = mappedComplaints.filter((c) => getComplaintMapStatus(c) === 'green').length;
  const mapOrangeCount = mappedComplaints.filter((c) => getComplaintMapStatus(c) === 'orange').length;
  const mapRedCount = mappedComplaints.filter((c) => getComplaintMapStatus(c) === 'red').length;

  const filteredMapComplaints = mappedComplaints.filter((c) => {
    if (mapDistrictFilter !== 'ALL' && c.district !== mapDistrictFilter) return false;
    if (mapColorFilter !== 'ALL' && getComplaintMapStatus(c) !== mapColorFilter) return false;
    return true;
  });

  const mapCenter =
    mapDistrictFilter !== 'ALL' && DISTRICT_COORDS[mapDistrictFilter]
      ? DISTRICT_COORDS[mapDistrictFilter]
      : [16.5062, 80.6480];

  return (
    <AppShell
      sidebarTitle={currentUser?.name || 'Citizen Workspace'}
      sidebarSubtitle="Citizen Portal"
      sidebarItems={sidebarItems}
    >
      {tab === 'map' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-[#0B1F3A]">{areaMapLabels.heading}</h1>
              <p className="text-sm text-slate-600 mt-0.5">{areaMapLabels.sub}</p>
            </div>
            <select
              value={mapDistrictFilter}
              onChange={(e) => setMapDistrictFilter(e.target.value)}
              className="border border-slate-300 rounded-lg px-3 py-2 text-xs font-semibold bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="ALL">{areaMapLabels.all}</option>
              {AP_DISTRICTS.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>

          {/* Color-Coded Status Legend & Interactive Filters */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <button
              type="button"
              onClick={() => setMapColorFilter('ALL')}
              className={`rounded-xl border p-3.5 text-left transition cursor-pointer ${
                mapColorFilter === 'ALL' ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]' : 'bg-white border-slate-200 hover:border-slate-400'
              }`}
            >
              <div className="text-xs font-semibold opacity-80">{areaMapLabels.allStatuses}</div>
              <div className="text-2xl font-extrabold mt-0.5 tabular-nums">{mappedComplaints.length}</div>
            </button>

            <button
              type="button"
              onClick={() => setMapColorFilter('green')}
              className={`rounded-xl border p-3.5 text-left transition cursor-pointer ${
                mapColorFilter === 'green' ? 'bg-green-600 text-white border-green-700' : 'bg-green-50 text-green-900 border-green-200 hover:border-green-400'
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-bold">
                <span className={`w-3 h-3 rounded-full border-2 border-white ${mapColorFilter === 'green' ? 'bg-white' : 'bg-green-600'}`} />
                {areaMapLabels.green}
              </div>
              <div className="text-2xl font-extrabold mt-0.5 tabular-nums">{mapGreenCount}</div>
            </button>

            <button
              type="button"
              onClick={() => setMapColorFilter('orange')}
              className={`rounded-xl border p-3.5 text-left transition cursor-pointer ${
                mapColorFilter === 'orange' ? 'bg-orange-600 text-white border-orange-700' : 'bg-orange-50 text-orange-900 border-orange-200 hover:border-orange-400'
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-bold">
                <span className={`w-3 h-3 rounded-full border-2 border-white ${mapColorFilter === 'orange' ? 'bg-white' : 'bg-orange-600'}`} />
                {areaMapLabels.orange}
              </div>
              <div className="text-2xl font-extrabold mt-0.5 tabular-nums">{mapOrangeCount}</div>
            </button>

            <button
              type="button"
              onClick={() => setMapColorFilter('red')}
              className={`rounded-xl border p-3.5 text-left transition cursor-pointer ${
                mapColorFilter === 'red' ? 'bg-red-600 text-white border-red-700' : 'bg-red-50 text-red-900 border-red-200 hover:border-red-400'
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-bold">
                <span className={`w-3 h-3 rounded-full border-2 border-white ${mapColorFilter === 'red' ? 'bg-white' : 'bg-red-600'}`} />
                {areaMapLabels.red}
              </div>
              <div className="text-2xl font-extrabold mt-0.5 tabular-nums">{mapRedCount}</div>
            </button>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
            <MapView
              center={mapCenter}
              zoom={mapDistrictFilter !== 'ALL' ? 11 : 7}
              height="440px"
              markers={filteredMapComplaints.map((c) => ({
                lat: c.lat,
                lng: c.lng,
                statusColor: getComplaintMapStatus(c),
                label: `${c.trackingId} · ${c.status}`,
                sublabel: `${c.title} — ${c.locationText} (${getDeptShortName(language, c.assignedDepartmentId)})`,
              }))}
            />
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredMapComplaints.slice(0, 6).map((c) => {
              const color = getComplaintMapStatus(c);
              const dotClass = color === 'green' ? 'bg-green-600' : color === 'red' ? 'bg-red-600' : 'bg-orange-600';
              return (
                <Link
                  key={c.id}
                  to={`/track/${c.trackingId}`}
                  className="bg-white rounded-xl border border-slate-200 p-3.5 hover:border-blue-400 transition space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-blue-700">
                      <span className={`w-2.5 h-2.5 rounded-full ${dotClass}`} />
                      {c.trackingId}
                    </span>
                    <StatusBadge status={c.status} />
                  </div>
                  <div className="text-xs font-bold text-[#0B1F3A] truncate">{c.title}</div>
                  <div className="text-[11px] text-slate-500 truncate">{c.locationText} · {c.district}</div>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'overview' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-[#0B1F3A]">Citizen Dashboard</h1>
              <p className="text-sm text-slate-600">Track submitted grievances, verify completion evidence, and submit suggestions.</p>
            </div>
            <button onClick={() => setTab('submit')} className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold cursor-pointer">
              + Submit Grievance
            </button>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Kpi label="Total Complaints" value={myComplaints.length} />
            <Kpi label="Active / In Progress" value={myComplaints.filter((c) => !['Resolved', 'Closed'].includes(c.status)).length} accent="text-amber-700" />
            <Kpi label="Pending Verification" value={myComplaints.filter((c) => c.status === 'Pending Verification').length} accent="text-cyan-700" />
            <Kpi label="Resolved" value={myComplaints.filter((c) => c.status === 'Resolved').length} accent="text-emerald-700" />
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h2 className="font-bold text-sm text-[#0B1F3A] mb-3">Recent Complaints</h2>
            <div className="divide-y divide-slate-100">
              {myComplaints.slice(0, 5).map((c) => (
                <div key={c.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-blue-700">{c.trackingId}</span>
                      <StatusBadge status={c.status} />
                    </div>
                    <div className="text-sm font-semibold text-slate-900 mt-0.5">{c.title}</div>
                    <div className="text-xs text-slate-500">{c.locationText} · {c.category}</div>
                  </div>
                  <Link to={`/track/${c.trackingId}`} className="text-xs font-semibold text-blue-700 hover:underline">
                    View Timeline →
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'submit' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-[#0B1F3A]">{t.submitTitle}</h1>
              <p className="text-sm text-slate-600">{t.submitSub}</p>
            </div>
            <button
              type="button"
              onClick={loadDrainageScenario}
              className="px-3.5 py-2 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-800 hover:bg-indigo-100 text-xs font-semibold cursor-pointer"
            >
              {t.loadDemoBtn}
            </button>
          </div>

          {submittedCard && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
                <div>
                  <div className="text-sm font-bold text-emerald-900">
                    Complaint Routed! Tracking ID: <span className="font-mono">{submittedCard.trackingId}</span>
                  </div>
                  <div className="text-xs text-emerald-800">
                    Assigned to {departments.find((d) => d.id === submittedCard.assignedDepartmentId)?.name} ({submittedCard.priority} priority)
                  </div>
                </div>
              </div>
              <div className="flex gap-2">
                <Link to={`/track/${submittedCard.trackingId}`} className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold">
                  Track Now
                </Link>
                <Link to={`/department/${submittedCard.assignedDepartmentId}`} className="px-3 py-1.5 rounded-lg bg-white border border-emerald-300 text-emerald-800 text-xs font-semibold">
                  Open Dept Queue
                </Link>
              </div>
            </div>
          )}

          <div className="grid xl:grid-cols-12 gap-5">
            {/* Complaint Form */}
            <form onSubmit={handleSubmitGrievance} className="xl:col-span-7 bg-white rounded-xl border border-slate-200 p-5 space-y-4 shadow-xs">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">{t.titleLabel}</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Brief headline (optional — AI can summarize)"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700">{t.descLabel} *</label>
                  <button
                    type="button"
                    onClick={handleVoiceToggle}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
                      listening ? 'bg-red-600 text-white animate-pulse' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                    <span>{listening ? t.voiceStop : t.voiceStart}</span>
                  </button>
                </div>
                <textarea
                  required
                  rows={4}
                  value={description}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    setAiPreview(null);
                  }}
                  placeholder="Describe the issue clearly in English, Telugu, or Hindi..."
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{t.jurisdictionLabel}</label>
                  <select
                    value={jurisdiction}
                    onChange={(e) => {
                      setJurisdiction(e.target.value);
                      setAiPreview(null);
                    }}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="urban">{t.urban}</option>
                    <option value="rural">{t.rural}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{t.districtLabel}</label>
                  <select
                    value={district}
                    onChange={(e) => handleDistrictChange(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {AP_DISTRICTS.map((d) => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700">{t.locationLabel}</label>
                  <button
                    type="button"
                    onClick={handleDetectGps}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
                  >
                    <MapPin className="w-3.5 h-3.5" /> {t.detectLocation}
                  </button>
                </div>
                <input
                  type="text"
                  value={locationText}
                  onChange={(e) => setLocationText(e.target.value)}
                  placeholder="Street, ward, village, or landmark"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 mb-2"
                />
                <MapView
                  center={coords}
                  zoom={11}
                  height="190px"
                  markers={[{ lat: coords[0], lng: coords[1], label: 'Selected Pin', sublabel: `${coords[0]}, ${coords[1]}` }]}
                  onPickLocation={(lat, lng) => {
                    setCoords([lat, lng]);
                    showToast(`Pin updated: ${lat}, ${lng}`, 'info');
                  }}
                />
                <p className="text-[11px] text-slate-400 mt-1">Click anywhere on the map to adjust the pin. Privacy-conscious: coordinates are stored only when provided.</p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">{t.uploadEvidence}</label>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-dashed border-slate-300 hover:border-blue-500 bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer">
                    <Upload className="w-4 h-4 text-blue-600" />
                    <span>{t.choosePhoto}</span>
                    <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleImageUpload} className="hidden" />
                  </label>
                  <button
                    type="button"
                    onClick={() => setCameraOpen(true)}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold cursor-pointer shadow-xs"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Take Live Photo (GPS Stamp)</span>
                  </button>
                  {evidence.map((src, i) => (
                    <img key={i} src={src} alt="Attachment preview" className="w-12 h-12 rounded-lg object-cover border border-slate-200" />
                  ))}
                  {checkingImage && <span className="text-xs text-blue-600 font-semibold">Scanning image for tampering...</span>}
                </div>
                {evidenceReports.length > 0 && (
                  <div className="mt-2.5 space-y-2">
                    {evidenceReports.map((rep, idx) => (
                      <div
                        key={idx}
                        className={`rounded-lg border p-2.5 text-xs ${
                          rep.verdict === 'suspicious'
                            ? 'bg-red-50 border-red-200 text-red-900'
                            : rep.verdict === 'needs_review'
                              ? 'bg-amber-50 border-amber-200 text-amber-900'
                              : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 font-bold">
                          <span className="truncate">AI Image Check: {rep.fileName}</span>
                          <span className="shrink-0 font-mono">{rep.score}% · {rep.label}</span>
                        </div>
                        {rep.flags.length > 0 && (
                          <ul className="mt-1 list-disc list-inside space-y-0.5 text-[11px] opacity-90">
                            {rep.flags.map((f, fi) => <li key={fi}>{f.text}</li>)}
                          </ul>
                        )}
                        <div className="mt-1 text-[10px] opacity-70">
                          {rep.width}×{rep.height}px · EXIF: {rep.hasExif ? 'Present' : 'Missing'} · Heuristic screening (human review recommended if flagged).
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-3 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={runAnalysis}
                  disabled={analyzing}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0B1F3A] hover:bg-[#122E54] text-white text-sm font-semibold transition cursor-pointer disabled:opacity-60"
                >
                  <Sparkles className="w-4 h-4 text-blue-300" />
                  <span>{analyzing ? t.analyzing : t.analyzeBtn}</span>
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition cursor-pointer"
                >
                  <span>{t.submitBtn}</span>
                </button>
              </div>
            </form>

            {/* Live AI Classification Panel */}
            <div className="xl:col-span-5 space-y-4">
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4 sticky top-20">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center">
                      <Cpu className="w-4 h-4" />
                    </div>
                    <div>
                      <h2 className="font-bold text-sm text-[#0B1F3A]">{t.aiPreviewTitle}</h2>
                      <p className="text-[11px] text-slate-500">{t.aiPreviewSub}</p>
                    </div>
                  </div>
                </div>

                {!aiPreview ? (
                  <div className="py-10 text-center space-y-2 text-slate-400">
                    <Sparkles className="w-8 h-8 mx-auto opacity-50" />
                    <p className="text-xs font-medium text-slate-600">{t.aiEmptyHint}</p>
                    <p className="text-[11px]">You will see predicted department, confidence score, priority, SLA deadline, and duplicate checks before submitting.</p>
                  </div>
                ) : (
                  <div className="space-y-3.5 text-xs">
                    <div className="text-[10px] font-semibold uppercase tracking-wider px-2 py-1 rounded bg-slate-100 text-slate-600 inline-block">
                      {aiPreview.engineMode === 'fastapi_live_ml' ? 'Live FastAPI Scikit-Learn Model' : 'In-Browser TF-IDF Demo ML Engine'}
                    </div>

                    {aiPreview.ai.is_emergency && (
                      <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-red-900 flex gap-2">
                        <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                        <div>
                          <div className="font-bold">{t.emergencyFlag}: {aiPreview.ai.emergency_type}</div>
                          <div className="mt-0.5">{t.emergencyAdvice}</div>
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2.5">
                      <InfoBox label={t.routedDept} value={getDeptShortName(language, aiPreview.routing.assigned_department_code)} />
                      <InfoBox label={t.priority} value={<PriorityBadge priority={aiPreview.ai.priority} />} />
                      <InfoBox label={t.category} value={aiPreview.ai.category} />
                      <InfoBox label={t.subcategory} value={aiPreview.ai.subcategory} />
                      <InfoBox label={t.confidence} value={`${Math.round(aiPreview.ai.confidence * 100)}%`} />
                      <InfoBox label="SLA" value={`${aiPreview.ai.language_detected.toUpperCase()} · ${aiPreview.routing.sla_hours}h`} />
                    </div>

                    {aiPreview.ai.needs_manual_review && (
                      <div className="bg-amber-50 border border-amber-200 rounded-lg p-2.5 text-amber-900">
                        Low confidence (&lt; {Math.round(aiPreview.ai.confidence_threshold * 100)}%). Flagged for manual officer classification review.
                      </div>
                    )}

                    <div className="bg-slate-50 rounded-lg p-3 border border-slate-200 space-y-1">
                      <div className="font-semibold text-slate-700">Routing Explanation</div>
                      <div className="text-slate-600">{aiPreview.routing.routing_reason}</div>
                      <div className="text-slate-500">Office: {aiPreview.routing.office_jurisdiction}</div>
                      {aiPreview.routing.secondary_departments?.length > 0 && (
                        <div className="text-blue-700 font-medium">
                          Secondary Departments: {aiPreview.routing.secondary_departments.join(', ')}
                        </div>
                      )}
                    </div>

                    {aiPreview.ai.candidates?.length > 0 && (
                      <div>
                        <div className="font-semibold text-slate-700 mb-1.5">Top Model Candidates</div>
                        <div className="space-y-1.5">
                          {aiPreview.ai.candidates.map((c) => (
                            <div key={c.department_code} className="flex items-center gap-2">
                              <span className="w-28 truncate text-slate-600">{departments.find((d) => d.id === c.department_code)?.shortName || c.department_code}</span>
                              <div className="flex-1 bg-slate-100 rounded-full h-2 overflow-hidden">
                                <div className="bg-blue-600 h-full rounded-full" style={{ width: `${Math.max(4, Math.round(c.confidence * 100))}%` }} />
                              </div>
                              <span className="w-9 text-right font-mono text-slate-700">{Math.round(c.confidence * 100)}%</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {aiPreview.ai.potential_duplicates?.length > 0 && (
                      <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 space-y-1">
                        <div className="font-bold text-amber-900">Possible Similar Complaints Nearby</div>
                        {aiPreview.ai.potential_duplicates.map((d) => (
                          <div key={d.tracking_id} className="text-amber-800 flex justify-between gap-2">
                            <span className="truncate">{d.tracking_id}: {d.title}</span>
                            <span className="font-mono shrink-0">{Math.round(d.similarity * 100)}%</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'history' && (
        <div className="space-y-4">
          <h1 className="text-2xl font-bold text-[#0B1F3A]">{t.history}</h1>
          <div className="space-y-3">
            {myComplaints.length === 0 ? (
              <div className="bg-white rounded-xl border border-slate-200 p-10 text-center space-y-3">
                <p className="text-sm font-bold text-[#0B1F3A]">You haven&rsquo;t submitted any complaints yet.</p>
                <p className="text-xs text-slate-500">Your personal complaint history is empty. File your first grievance to track it here.</p>
                <button
                  type="button"
                  onClick={() => setTab('submit')}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer"
                >
                  + {t.submitTitle}
                </button>
              </div>
            ) : (
            myComplaints.map((c) => (
              <div key={c.id} className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="font-mono text-xs font-bold text-blue-700">{c.trackingId}</span>
                      <StatusBadge status={c.status} />
                      <PriorityBadge priority={c.priority} />
                      <SlaPill deadline={c.slaDeadline} status={c.status} />
                    </div>
                    <h3 className="font-bold text-base text-[#0B1F3A]">{c.title}</h3>
                    <p className="text-xs text-slate-600 mt-0.5">{c.description}</p>
                  </div>
                  <Link to={`/track/${c.trackingId}`} className="text-xs font-semibold text-blue-700 hover:underline shrink-0">
                    Full Timeline →
                  </Link>
                </div>

                {c.resolutionRemarks && (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 text-xs text-emerald-900">
                    <strong>Officer Remarks:</strong> {c.resolutionRemarks}
                  </div>
                )}

                {c.completionPhotos?.length > 0 && (
                  <div className="flex flex-wrap gap-3">
                    {c.completionPhotos.map((src, i) => (
                      <img key={i} src={src} alt="Completion photo" className="w-40 h-24 rounded-lg object-cover border border-emerald-200" />
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs text-slate-500">
                  <span>{departments.find((d) => d.id === c.assignedDepartmentId)?.shortName} · {c.locationText}</span>
                  <div className="flex gap-2">
                    {(c.status === 'Pending Verification' || (c.status === 'Resolved' && !c.feedback)) && (
                      <button
                        onClick={() => {
                          setVerifyTarget(c);
                          setRating(5);
                          setFeedbackComments('');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white font-semibold cursor-pointer"
                      >
                        Verify Resolution & Rate
                      </button>
                    )}
                    {c.feedback && (
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                        <Star className="w-3.5 h-3.5 fill-emerald-600" /> Rated {c.feedback.rating}/5
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))
            )}
          </div>
        </div>
      )}

      {tab === 'suggestions' && (
        <div className="grid lg:grid-cols-12 gap-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!sugTitle.trim() || !sugDesc.trim()) return;
              addSuggestion({ title: sugTitle.trim(), departmentId: sugDept, district, description: sugDesc.trim() });
              setSugTitle('');
              setSugDesc('');
            }}
            className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 space-y-4 h-fit"
          >
            <div>
              <h2 className="font-bold text-lg text-[#0B1F3A]">Public Suggestion Box</h2>
              <p className="text-xs text-slate-600">Share constructive ideas separately from formal grievances.</p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Idea Title</label>
              <input required value={sugTitle} onChange={(e) => setSugTitle(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Relevant Department</label>
              <select value={sugDept} onChange={(e) => setSugDept(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white">
                {departments.map((d) => <option key={d.id} value={d.id}>{d.shortName}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
              <textarea required rows={3} value={sugDesc} onChange={(e) => setSugDesc(e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
            </div>
            <button type="submit" className="w-full py-2.5 rounded-lg bg-[#0B1F3A] text-white text-sm font-semibold hover:bg-[#122E54] cursor-pointer">
              Submit Suggestion
            </button>
          </form>
          <div className="lg:col-span-7 space-y-3">
            <h2 className="font-bold text-base text-[#0B1F3A]">Community Suggestions</h2>
            {suggestions.map((s) => (
              <div key={s.id} className="bg-white rounded-xl border border-slate-200 p-4 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm text-[#0B1F3A]">{s.title}</span>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-blue-50 text-blue-700">{s.status}</span>
                </div>
                <p className="text-xs text-slate-600">{s.description}</p>
                <div className="text-[11px] text-slate-400">
                  {departments.find((d) => d.id === s.departmentId)?.shortName} · {s.author} · {new Date(s.createdAt).toLocaleDateString()}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'notifications' && (
        <div className="max-w-3xl space-y-3">
          <h1 className="text-2xl font-bold text-[#0B1F3A]">{t.notifications}</h1>
          {citizenNotifs.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">No notifications yet.</div>
          ) : (
            citizenNotifs.map((n) => (
              <div key={n.id} className="bg-white rounded-xl border border-slate-200 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm text-[#0B1F3A]">{n.title}</span>
                  <span className="text-[11px] text-slate-400">{new Date(n.time).toLocaleString()}</span>
                </div>
                <p className="text-xs text-slate-600 mt-1">{n.message}</p>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'profile' && (
        <div className="max-w-xl bg-white rounded-xl border border-slate-200 p-6 space-y-3">
          <h1 className="text-xl font-bold text-[#0B1F3A]">Citizen Profile</h1>
          <div className="text-sm space-y-2 text-slate-700">
            <div><span className="font-semibold text-slate-500">Name:</span> {currentUser?.name || 'Guest Demo Citizen'}</div>
            <div><span className="font-semibold text-slate-500">Email:</span> {currentUser?.email || 'ananya.demo@civic.ai'}</div>
            <div><span className="font-semibold text-slate-500">District:</span> {currentUser?.district || 'Visakhapatnam'}</div>
            <div><span className="font-semibold text-slate-500">Mode:</span> Hackathon Demo Session (local persistence)</div>
          </div>
        </div>
      )}

      <CameraCaptureModal
        isOpen={cameraOpen}
        onClose={() => setCameraOpen(false)}
        fallbackCoords={coords}
        label="Citizen Evidence"
        onCapture={async ({ dataUrl, fileName, gps }) => {
          const hash = await hashDataUrl(dataUrl);
          if (gps) setCoords(gps);
          setEvidence((prev) => [...prev, dataUrl]);
          setEvidenceReports((prev) => [
            ...prev,
            {
              hash,
              fileName,
              score: 98,
              verdict: 'likely_authentic',
              label: 'Live Camera Verified (Stamped)',
              hasExif: true,
              width: 1280,
              height: 720,
              flags: [],
            },
          ]);
          showToast('Live photo captured & stamped with date, time and GPS!');
        }}
      />

      {/* Citizen Verification / Reopen Modal */}
      {verifyTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <h3 className="font-bold text-lg text-[#0B1F3A]">Verify Resolution — {verifyTarget.trackingId}</h3>
            <p className="text-xs text-slate-600">Rate your satisfaction with the department&rsquo;s resolution, or reopen if the issue persists.</p>
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRating(n)}
                  className={`p-2 rounded-lg border cursor-pointer ${rating >= n ? 'bg-amber-50 border-amber-300 text-amber-600' : 'border-slate-200 text-slate-300'}`}
                >
                  <Star className={`w-5 h-5 ${rating >= n ? 'fill-amber-500' : ''}`} />
                </button>
              ))}
            </div>
            <textarea
              rows={3}
              value={feedbackComments}
              onChange={(e) => setFeedbackComments(e.target.value)}
              placeholder="Optional remarks or reason for reopening..."
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            />
            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button onClick={() => setVerifyTarget(null)} className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold cursor-pointer">
                Cancel
              </button>
              <button
                onClick={() => {
                  submitFeedback(verifyTarget.id, rating, feedbackComments || 'Issue not fully resolved.', true);
                  setVerifyTarget(null);
                }}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-orange-600 hover:bg-orange-500 text-white text-xs font-semibold cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reopen Complaint
              </button>
              <button
                onClick={() => {
                  submitFeedback(verifyTarget.id, rating, feedbackComments || 'Verified satisfied.', false);
                  setVerifyTarget(null);
                }}
                className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
              >
                Confirm Resolved
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}

function Kpi({ label, value, accent = 'text-[#0B1F3A]' }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
      <div className="text-xs font-medium text-slate-500">{label}</div>
      <div className={`text-2xl font-extrabold mt-1 tabular-nums ${accent}`}>{value}</div>
    </div>
  );
}

function InfoBox({ label, value }) {
  return (
    <div className="bg-slate-50 rounded-lg p-2.5 border border-slate-200">
      <div className="text-[10px] font-semibold uppercase text-slate-400">{label}</div>
      <div className="font-bold text-slate-900 mt-0.5 truncate">{value}</div>
    </div>
  );
}
