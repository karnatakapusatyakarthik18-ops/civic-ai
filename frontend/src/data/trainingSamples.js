// Shared labelled training corpus mirrored from backend/data/complaints_dataset.csv
// Used by the in-browser TF-IDF + Multinomial Naive Bayes fallback engine when
// the Python FastAPI server is offline.
export const TRAINING_SAMPLES = [
  { text: 'No update on my land mutation application for three months at tahsildar office', department: 'revenue', category: 'Land records', subcategory: 'Land mutation' },
  { text: 'Error in pattadar passbook and survey number in meebhoomi land records', department: 'revenue', category: 'Land records', subcategory: 'Land records' },
  { text: 'Delay in issuing caste and income certificate from revenue office', department: 'revenue', category: 'Certificates', subcategory: 'Certificates' },
  { text: 'My house site patta allotment has not been registered yet', department: 'revenue', category: 'House sites', subcategory: 'House sites' },
  { text: 'Illegal encroachment on government poramboke land in our survey number', department: 'revenue', category: 'Land records', subcategory: 'Land records' },
  { text: 'Family member certificate and residence certificate application pending', department: 'revenue', category: 'Certificates', subcategory: 'Certificates' },

  { text: 'There is a major drainage blockage near our residential area and wastewater is overflowing onto the road', department: 'maud', category: 'Drainage', subcategory: 'Drainage' },
  { text: 'Sewer manhole is broken and overflowing foul water near the main market', department: 'maud', category: 'Drainage', subcategory: 'Drainage' },
  { text: 'There has been no drinking water supply in our area for five days', department: 'maud', category: 'Water supply', subcategory: 'Drinking water interruption' },
  { text: 'Deep potholes on the urban colony road causing accidents every morning', department: 'maud', category: 'Urban roads', subcategory: 'Urban roads' },
  { text: 'Garbage has not been collected in our street for a week creating bad smell', department: 'maud', category: 'Sanitation', subcategory: 'Sanitation' },
  { text: 'Online property tax assessment doubled without prior notice', department: 'maud', category: 'Property tax', subcategory: 'Property tax' },
  { text: 'Municipal street lights are not working on the main residential avenue', department: 'maud', category: 'Sanitation', subcategory: 'Sanitation' },
  { text: 'Stormwater drain collapsed during heavy rains flooding city apartments', department: 'maud', category: 'Drainage', subcategory: 'Drainage' },
  { text: 'Major building collapse at old commercial complex people may be trapped', department: 'maud', category: 'Urban roads', subcategory: 'Building collapse' },

  { text: 'Village approach road is completely damaged with mud and potholes after rain', department: 'panchayat_raj', category: 'Rural roads', subcategory: 'Rural roads' },
  { text: 'MGNREGS wage payment has not been credited for the past four weeks', department: 'panchayat_raj', category: 'MGNREGS', subcategory: 'MGNREGS' },
  { text: 'Open drainage and garbage dump near village panchayat school', department: 'panchayat_raj', category: 'Village sanitation', subcategory: 'Village sanitation' },
  { text: 'Hand pump and rural drinking water overhead tank not working in our village', department: 'panchayat_raj', category: 'Rural water supply', subcategory: 'Drinking water interruption' },
  { text: 'No rural sanitation workers cleaning village lanes for ten days', department: 'panchayat_raj', category: 'Village sanitation', subcategory: 'Village sanitation' },
  { text: 'Gram panchayat culvert broken cutting off tractor access to farms', department: 'panchayat_raj', category: 'Rural roads', subcategory: 'Rural roads' },

  { text: 'Station house officer is delaying registration of FIR for stolen motorcycle', department: 'police', category: 'FIR-related delays', subcategory: 'FIR-related delays' },
  { text: 'Traffic signal at junction is out of order causing severe congestion and accidents', department: 'police', category: 'Traffic complaints', subcategory: 'Traffic complaints' },
  { text: 'Noise pollution and late night nuisance threatening law and order in our lane', department: 'police', category: 'Law and order', subcategory: 'Law and order' },
  { text: 'Rash driving and illegal parking blocking emergency ambulance route', department: 'police', category: 'Traffic complaints', subcategory: 'Traffic complaints' },
  { text: 'Fire hazard reported inside congested market godown with heavy smoke', department: 'police', category: 'Law and order', subcategory: 'Fire hazard' },

  { text: 'Frequent unscheduled power cuts lasting six hours every evening in APEPDCL zone', department: 'energy', category: 'Power cuts', subcategory: 'Power cuts' },
  { text: 'Abnormal electricity bill received three times higher than normal meter reading', department: 'energy', category: 'Electricity billing', subcategory: 'Electricity billing' },
  { text: 'Sparking transformer and fallen live electric wire near footpath', department: 'energy', category: 'Power cuts', subcategory: 'Power hazard' },
  { text: 'Applied for new domestic electricity meter connection two months ago no update', department: 'energy', category: 'New meters', subcategory: 'New meters' },
  { text: 'Low voltage fluctuations damaging household appliances in APSPDCL feeder area', department: 'energy', category: 'APEPDCL / APSPDCL', subcategory: 'Voltage fluctuation' },

  { text: 'Government hospital emergency ward has no duty doctor at night', department: 'health', category: 'Government hospitals', subcategory: 'Government hospitals' },
  { text: 'Aarogyasri health card pre authorization rejected unfairly for surgery', department: 'health', category: 'Aarogyasri', subcategory: 'Aarogyasri' },
  { text: 'Toilets and maternity ward inside PHC are extremely unhygienic and dirty', department: 'health', category: 'Hospital sanitation', subcategory: 'Hospital sanitation' },
  { text: 'Essential medicines out of stock at government community health centre', department: 'health', category: 'Government hospitals', subcategory: 'Medicine shortage' },
  { text: 'Ambulance response took over an hour for road accident patient', department: 'health', category: 'Government hospitals', subcategory: 'Emergency response' },

  { text: 'Midday meal served at government high school is poorly cooked and lacks hygiene', department: 'school_edu', category: 'Midday meals', subcategory: 'Midday meals' },
  { text: 'No drinking water or working toilets for girl students in ZP school', department: 'school_edu', category: 'Government school facilities', subcategory: 'School sanitation' },
  { text: 'Mathematics teacher post vacant for six months affecting board exam students', department: 'school_edu', category: 'Teacher-related complaints', subcategory: 'Staff vacancy' },
  { text: 'Ceiling plaster falling inside primary school classroom during lessons', department: 'school_edu', category: 'Government school facilities', subcategory: 'Building safety' },

  { text: 'Ration dealer is giving less rice weight than allotted PDS quota', department: 'civil_supplies', category: 'PDS distribution', subcategory: 'PDS distribution' },
  { text: 'New rice ration card application stuck for months without approval', department: 'civil_supplies', category: 'Ration cards', subcategory: 'Ration cards' },
  { text: 'Fair price ration shop remains closed during scheduled distribution hours', department: 'civil_supplies', category: 'Ration shop complaints', subcategory: 'Ration shop complaints' },
  { text: 'Poor quality grains with stones supplied through PDS ration shop', department: 'civil_supplies', category: 'PDS distribution', subcategory: 'Grain quality' },

  { text: 'Post matric scholarship reimbursement has not been credited to student account', department: 'social_welfare', category: 'Scholarships', subcategory: 'Scholarships' },
  { text: 'BC and SC welfare hostel food quality and water supply are very poor', department: 'social_welfare', category: 'Hostels', subcategory: 'Hostels' },
  { text: 'Old age welfare pension stopped abruptly without any verification notice', department: 'social_welfare', category: 'Welfare pensions', subcategory: 'Welfare pensions' },
  { text: 'Welfare hostel building roof is leaking during monsoon rains', department: 'social_welfare', category: 'Hostels', subcategory: 'Hostel infrastructure' },

  { text: 'Irrigation canal breach flooding standing paddy fields near village', department: 'water_resources', category: 'Canals', subcategory: 'Canal breach' },
  { text: 'Desilting not done in main irrigation canal blocking water to tail end farms', department: 'water_resources', category: 'Irrigation', subcategory: 'Irrigation' },
  { text: 'Sluice gate valve leaking heavily wasting reservoir water', department: 'water_resources', category: 'Water-resource complaints', subcategory: 'Sluice gate' },
  { text: 'Flooding near river embankment threatening nearby low lying houses', department: 'water_resources', category: 'Canals', subcategory: 'Flooding hazard' },

  { text: 'Huge crater and damaged asphalt on state highway near toll plaza', department: 'transport_rb', category: 'State highways', subcategory: 'State highways' },
  { text: 'Driving licence renewal delayed even after passing test at RTO office', department: 'transport_rb', category: 'Driving licences', subcategory: 'Driving licences' },
  { text: 'RC transfer and vehicle fitness certificate pending at RTO counter', department: 'transport_rb', category: 'RTO services', subcategory: 'RTO services' },
  { text: 'State highway bridge railing broken creating fatal accident hazard', department: 'transport_rb', category: 'State highways', subcategory: 'Highway safety' },

  { text: 'Government housing scheme second installment subsidy not released', department: 'housing', category: 'Construction subsidies', subcategory: 'Construction subsidies' },
  { text: 'Sanctioned house colony lacks basic approach road and electricity poles', department: 'housing', category: 'Government housing schemes', subcategory: 'Colony amenities' },
  { text: 'Incomplete house construction under state housing project stalled by contractor', department: 'housing', category: 'Government housing schemes', subcategory: 'Construction delay' },

  { text: 'Rythu Bharosa investment support amount not credited to farmer bank account', department: 'agriculture', category: 'Rythu Bharosa', subcategory: 'Rythu Bharosa' },
  { text: 'Crop insurance claim rejected despite total flood damage to cotton crop', department: 'agriculture', category: 'Crop insurance', subcategory: 'Crop insurance' },
  { text: 'Fertilizer and seed input subsidy delayed at Rythu Bharosa Kendra', department: 'agriculture', category: 'Input subsidies', subcategory: 'Input subsidies' },

  { text: 'Ward sachivalayam counter closed during morning working hours no staff present', department: 'gsws', category: 'Secretariat service delivery', subcategory: 'Secretariat service delivery' },
  { text: 'Village volunteer not delivering pension and welfare documents on time', department: 'gsws', category: 'Volunteer-related service issues', subcategory: 'Volunteer service' },
  { text: 'GSWS portal biometric authentication failing repeatedly for senior citizens', department: 'gsws', category: 'Secretariat service delivery', subcategory: 'Portal issue' },

  { text: 'Temple administration funds and sanitation inside endowments shrine neglected', department: 'endowments_welfare', category: 'Temple administration', subcategory: 'Temple administration' },
  { text: 'Tribal welfare ashram school lacks proper bedding and solar lighting', department: 'endowments_welfare', category: 'Tribal and BC welfare services', subcategory: 'Tribal welfare' },
  { text: 'BC welfare corporation self employment loan subsidy not disbursed', department: 'endowments_welfare', category: 'Community welfare schemes', subcategory: 'BC welfare' },
];
