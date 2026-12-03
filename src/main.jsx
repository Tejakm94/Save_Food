import React, { useEffect, useMemo, useState } from 'react';
import { api, getToken, setToken } from './api';
import { createRoot } from 'react-dom/client';
import { HeartHandshake, Utensils, Users, Building2, ShieldCheck, Truck, Leaf, LogIn, UserPlus, MapPin, CheckCircle2, Clock3, Package, LogOut, Plus, X, Menu } from 'lucide-react';
import './styles.css';
import './impact.css';


function App() {
  const [users, setUsers] = useState([]);
  const [donations, setDonations] = useState([]);
  const [requests, setRequests] = useState([]);
  const [session, setSession] = useState(null);
  const [page, setPage] = useState('home');
  const [authMode, setAuthMode] = useState('register');
  const [authRole, setAuthRole] = useState('donor');
  const [form, setForm] = useState({name:'',email:'',phone:'',password:'',type:'Orphanage',district:'',city:'',address:'',pincode:'',beneficiaries:'',gps:''});
  const [login, setLogin] = useState({email:'',password:''});
  const [food, setFood] = useState({description:'',quantity:'',category:'Vegetarian',expiry:''});
  const [need, setNeed] = useState({people:'',meals:'',requiredBy:'',notes:''});
  const [notice, setNotice] = useState('');
  const [query, setQuery] = useState('');
  const [mobileMenu, setMobileMenu] = useState(false);

  const refreshData = async (activeSession = session) => {
    try {
      const directory = await api('/api/receivers'); let nextUsers = directory;
      if (activeSession?.role === 'admin') nextUsers = [...directory, ...await api('/api/admin/receivers/pending')];
      setUsers(nextUsers);
      if (activeSession) { const [d,r] = await Promise.all([api('/api/donations'),api('/api/requests')]); setDonations(d); setRequests(r); }
    } catch (error) { notify(error.message); }
  };
  useEffect(() => {
    let alive = true;
    (async () => { try { const directory=await api('/api/receivers'); if(alive)setUsers(directory);
      if(getToken()){const me=await api('/api/auth/me'); if(!alive)return; const active={id:me.id,role:me.role,name:me.name,email:me.email}; setSession(active); await refreshData(active);}
    } catch(error){setToken(null);if(alive)notify(error.message);} })();
    return ()=>{alive=false;};
  }, []);
  const verifiedReceivers = users.filter(u => u.role==='receiver' && u.verified);
  const activeRequests = requests.filter(r => r.status==='Open');
  const peopleNeedingFood = activeRequests.reduce((n,r)=>n+Number(r.people||0),0);
  const mealsDonated = donations.filter(d=>['Assigned','Collected','In transit','Delivered'].includes(d.status)).reduce((n,d)=>n+Number(d.quantity||0),0);
  const mealsDelivered = donations.filter(d=>d.status==='Delivered').reduce((n,d)=>n+Number(d.quantity||0),0);
  const orgCounts = ['Orphanage','Ashrama','NGO'].map(type => ({type,count:users.filter(u=>u.role==='receiver' && u.type===type).length}));
  const notify = message => { setNotice(message); window.setTimeout(()=>setNotice(''),3500); };
  const openAuth = (role, mode='register') => { setAuthRole(role); setAuthMode(mode); setPage('auth'); setNotice(''); };
  const captureGps = () => {
    if (!navigator.geolocation) return notify('GPS is not supported by this browser.');
    navigator.geolocation.getCurrentPosition(pos => setForm(v=>({...v,gps:pos.coords.latitude.toFixed(6)+', '+pos.coords.longitude.toFixed(6)})), () => notify('Location permission is required. Allow GPS and retry.'), {enableHighAccuracy:true,timeout:20000,maximumAge:0});
  };
  const register = async e => {
    e.preventDefault(); if(!form.gps)return notify('Capture your live GPS location before registering.');
    try {const result=await api('/api/auth/register',{method:'POST',body:JSON.stringify({...form,role:authRole})});setToken(result.token);const u=result.user;const active={id:u.id,role:u.role,name:u.name,email:u.email};setSession(active);await refreshData(active);setPage('portal');notify(authRole==='receiver'?'Registration submitted. Your organisation is pending admin verification.':'Donor registration completed.');}
    catch(error){notify(error.message);}
  };
  const signIn = async e => {e.preventDefault();try{const result=await api('/api/auth/login',{method:'POST',body:JSON.stringify(login)});setToken(result.token);const u=result.user;const active={id:u.id,role:u.role,name:u.name,email:u.email};setSession(active);await refreshData(active);setPage('portal');}catch(error){notify(error.message);}};
  const signOut = async () => {try{await api('/api/auth/logout',{method:'POST'});}catch{}setToken(null);setSession(null);setPage('home');};
  const submitDonation = async e => {e.preventDefault();if(!session||session.role!=='donor')return openAuth('donor');try{await api('/api/donations',{method:'POST',body:JSON.stringify({...food,quantity:Number(food.quantity)})});await refreshData();setFood({description:'',quantity:'',category:'Vegetarian',expiry:''});notify('Donation listed successfully.');setPage('portal');}catch(error){notify(error.message);}};
  const submitNeed = e => {
    e.preventDefault();
    const user=users.find(u=>u.id===session?.id);
    if(!user?.verified) return notify('Your organisation must be verified by an admin before requesting food.');
    api('/api/requests',{method:'POST',body:JSON.stringify({...need,people:Number(need.people),meals:Number(need.meals)})}).then(()=>refreshData()).then(()=>{setNeed({people:'',meals:'',requiredBy:'',notes:''});notify('Food requirement submitted.');setPage('portal');}).catch(error=>notify(error.message));
  };
  const approve = id => api(`/api/admin/receivers/${id}/approve`,{method:'POST'}).then(()=>refreshData()).then(()=>notify('Receiver organisation verified.')).catch(error=>notify(error.message));
  const updateDonation = (id,status) => api(`/api/admin/donations/${id}?status=${encodeURIComponent(status)}`,{method:'PATCH'}).then(()=>refreshData()).then(()=>notify('Donation status updated.')).catch(error=>notify(error.message));
  const myUser=users.find(u=>u.id===session?.id);
  const myDonations=donations.filter(d=>d.userId===session?.id);
  const myRequests=requests.filter(r=>r.userId===session?.id);
  const publicDirectory=verifiedReceivers.filter(u=>(u.name+' '+u.city+' '+u.type).toLowerCase().includes(query.toLowerCase()));

  return <div className="fb-app">
    <header className="fb-nav">
      <button className="fb-brand" onClick={()=>setPage('home')}><span className="fb-brand-icon"><Leaf/></span><span><b>FoodBridge</b><small>Share food. Share hope.</small></span></button>
      <button className="fb-menu" onClick={()=>setMobileMenu(v=>!v)}><Menu/></button>
      <nav className={mobileMenu?'fb-nav-links open':'fb-nav-links'}>
        <button onClick={()=>setPage('home')}>Home</button><button onClick={()=>{setQuery('');setPage('directory')}}>Verified organisations</button>
        {session ? <><button onClick={()=>setPage('portal')}>My portal</button><button className="fb-outline" onClick={signOut}><LogOut size={15}/> Sign out</button></> : <><button onClick={()=>openAuth('donor','login')}>Sign in</button><button className="fb-primary" onClick={()=>openAuth('donor')}>Register</button><button className="fb-admin-link" onClick={()=>openAuth('donor','login')}>Admin sign in</button></>}
      </nav>
    </header>

    {page==='home' && <>
      <section className="fb-hero">
        <div className="fb-hero-image" role="img" aria-label="Volunteers serving meals to people in need"></div>
        <div className="fb-hero-content"><span className="fb-eyebrow">KARNATAKA FOOD RESCUE NETWORK</span><h1>Good food deserves<br/><em>a good destination.</em></h1><p>We connect surplus food donors with verified orphanages, ashramas and NGOs that need meal support.</p><div className="fb-actions"><button className="fb-primary" onClick={()=>openAuth('donor')}>Donate food <Utensils size={17}/></button><button className="fb-secondary" onClick={()=>openAuth('receiver')}>Request food support <HeartHandshake size={17}/></button></div><small className="fb-note">Anyone can explore the homepage. Registration is required to use donor or receiver services.</small></div>
      </section>
      <section className="fb-impact">
        <div className="fb-section-heading"><span>OUR FOOD SUPPORT NETWORK</span><h2>Organisations joining FoodBridge.</h2><p>See how many food-support organisations have registered on the platform.</p></div>
        <div className="fb-impact-grid">
          <article><div className="fb-photo fb-photo-orphanage"></div><div className="fb-impact-copy"><span>REGISTERED ON FOODBRIDGE</span><b>{orgCounts[0].count.toLocaleString('en-IN')}</b><h3>Orphanages</h3><p>Orphanage organisations registered on FoodBridge.</p></div></article>
          <article><div className="fb-photo fb-photo-ashram"></div><div className="fb-impact-copy"><span>REGISTERED ON FOODBRIDGE</span><b>{orgCounts[1].count.toLocaleString('en-IN')}</b><h3>Ashramas</h3><p>Ashrama organisations registered on FoodBridge.</p></div></article>
          <article><div className="fb-photo fb-photo-ngo"></div><div className="fb-impact-copy"><span>REGISTERED ON FOODBRIDGE</span><b>{orgCounts[2].count.toLocaleString('en-IN')}</b><h3>NGOs</h3><p>NGOs registered on FoodBridge.</p></div></article>
        </div>
        <section className="fb-food-need"><div className="fb-food-need-copy"><span>UNDERSTANDING THE NEED IN INDIA</span><h2>Food insecurity is more than an empty plate.</h2><p>People can struggle to access enough nutritious food because of poverty, unstable income, rising food costs, displacement, illness or limited access to support. Children, older adults, people with disabilities and families facing emergencies can be especially vulnerable.</p><p>FoodBridge aims to connect safe surplus food with organisations supporting these communities. The number of people who need help in a particular area should be based on current, verified requests from local organisations—not guessed from national statistics.</p><small>Latest available UN/FAO estimate: 142.5 million people in India are undernourished, representing 9.8% of the population. This is a three-year average estimate, not a live count. Undernourishment measures insufficient dietary energy; it is not the same as the number of people seeking emergency food aid.</small><a href="https://unstats.un.org/sdgs/dataportal/countryprofiles/IND" target="_blank" rel="noreferrer">Source: UN SDG India country profile ↗</a></div><div className="fb-food-need-stat"><b>142.5M</b><strong>people undernourished</strong><span>Latest UN/FAO estimate</span><div className="fb-stat-divider"></div><b>9.8%</b><strong>of the population</strong><span>Prevalence of undernourishment</span></div></section>
        <p className="fb-data-note">Organisation counts reflect accounts registered on this browser prototype and are not national totals. They start at zero on a new browser.</p>
      </section>
      <section className="fb-how"><div><span>01</span><h3>Register</h3><p>Donors and receiver organisations create an account before using their portal.</p></div><div><span>02</span><h3>Verify & match</h3><p>Admins verify receiver organisations. Donors can then match available food with approved needs.</p></div><div><span>03</span><h3>Deliver & confirm</h3><p>Track the handoff and count meals only after delivery is confirmed.</p></div></section>
      <section className="fb-join"><h2>Be part of a food-conscious Karnataka.</h2><p>Whether you have surplus food or need support, start by registering.</p><div className="fb-actions"><button className="fb-primary" onClick={()=>openAuth('donor')}>Register as donor</button><button className="fb-secondary" onClick={()=>openAuth('receiver')}>Register as receiver</button></div></section>
    </>}

    {page==='auth' && <main className="fb-auth-wrap"><section className="fb-auth-card"><button className="fb-back" onClick={()=>setPage('home')}>← Back to homepage</button><div className="fb-auth-icon">{authRole==='donor'?<Utensils/>:<HeartHandshake/>}</div><h1>{authMode==='login'?'Sign in to FoodBridge':authRole==='donor'?'Donor registration':'Receiver organisation registration'}</h1><p>Homepage access is public. Registration and sign-in are required for donor and receiver portals.</p><div className="fb-tabs"><button className={authMode==='register'?'selected':''} onClick={()=>setAuthMode('register')}>Register</button><button className={authMode==='login'?'selected':''} onClick={()=>setAuthMode('login')}>Sign in</button></div>
      {authMode==='register'?<form onSubmit={register} className="fb-form">
        <label>Account type<select value={authRole} onChange={e=>setAuthRole(e.target.value)}><option value="donor">Food donor</option><option value="receiver">Food receiver organisation</option></select></label>
        <label>{authRole==='donor'?'Donor / business name':'Organisation name'}<input required value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="Enter name"/></label>
        {authRole==='receiver'&&<label>Organisation category<select value={form.type} onChange={e=>setForm({...form,type:e.target.value})}><option>Orphanage</option><option>Ashrama</option><option>NGO</option><option>Old-age home</option><option>Community kitchen</option></select></label>}
        <label>Email<input required type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/></label><label>Phone<input required value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})}/></label><label>Password<input required type="password" minLength="8" value={form.password} onChange={e=>setForm({...form,password:e.target.value})}/></label>
        <label>Street address<input required value={form.address} onChange={e=>setForm({...form,address:e.target.value})}/></label><div className="fb-two"><label>District<input required value={form.district} onChange={e=>setForm({...form,district:e.target.value})}/></label><label>City / town<input required value={form.city} onChange={e=>setForm({...form,city:e.target.value})}/></label></div><label>PIN code<input required pattern="[0-9]{6}" maxLength="6" value={form.pincode} onChange={e=>setForm({...form,pincode:e.target.value})}/></label>
        {authRole==='receiver'&&<label>People your organisation currently supports<input type="number" min="1" required value={form.beneficiaries} onChange={e=>setForm({...form,beneficiaries:e.target.value})}/></label>}
        <div className="fb-gps"><div><MapPin/><span><b>Live GPS location required</b><small>Capture your organisation location using browser permission.</small></span></div><button type="button" className="fb-secondary" onClick={captureGps}>Capture GPS</button>{form.gps&&<small className="fb-gps-ok"><CheckCircle2 size={14}/> {form.gps}</small>}</div>
        <button className="fb-primary fb-full">Create account</button>
      </form>:<form onSubmit={signIn} className="fb-form"><label>Email<input required type="email" value={login.email} onChange={e=>setLogin({...login,email:e.target.value})}/></label><label>Password<input required type="password" value={login.password} onChange={e=>setLogin({...login,password:e.target.value})}/></label><button className="fb-primary fb-full">Sign in</button></form>}
      <small className="fb-demo-warning">Prototype only: accounts are stored in this browser for demonstration. Production requires server-side authentication, encrypted password storage and protected APIs.</small>
    </section></main>}

    {page==='directory' && <main className="fb-workspace"><div className="fb-page-head"><div><span>PUBLIC DIRECTORY</span><h1>Verified receiver organisations</h1><p>Only organisations approved by FoodBridge administrators appear here.</p></div></div><input className="fb-search" placeholder="Search by organisation, category or city" value={query} onChange={e=>setQuery(e.target.value)}/><div className="fb-directory-grid">{publicDirectory.map(u=><article key={u.id}><div className="fb-org-icon"><Building2/></div><span className="fb-verified"><ShieldCheck size={14}/> Verified</span><h3>{u.name}</h3><p>{u.type} · {u.city}, {u.district}</p></article>)}</div>{publicDirectory.length===0&&<div className="fb-empty">No verified receiver organisations are listed yet.</div>}</main>}

    {page==='portal' && session && <main className="fb-workspace"><div className="fb-page-head"><div><span>{session.role.toUpperCase()} WORKSPACE</span><h1>Welcome, {session.name}</h1><p>{session.role==='admin'?'Review registrations and monitor verified impact.':session.role==='donor'?'Manage your food donations.':'Manage your organisation and food requirements.'}</p></div></div>
      {session.role==='admin' ? <><div className="fb-admin-grid"><div><b>{users.filter(u=>u.role==='receiver'&&u.verified).length}</b><span>Verified receivers</span></div><div><b>{users.filter(u=>u.role==='receiver'&&!u.verified).length}</b><span>Pending reviews</span></div><div><b>{mealsDonated}</b><span>Meals donated</span></div><div><b>{mealsDelivered}</b><span>Meals delivered</span></div></div><section className="fb-panel"><h2>Receiver verification queue</h2>{users.filter(u=>u.role==='receiver'&&!u.verified).map(u=><div className="fb-review" key={u.id}><div><b>{u.name}</b><p>{u.type} · {u.address}, {u.city}, {u.district} · {u.phone}</p><small>GPS: {u.gps}</small></div><button className="fb-primary" onClick={()=>approve(u.id)}><ShieldCheck size={15}/> Approve</button></div>)}{users.filter(u=>u.role==='receiver'&&!u.verified).length===0&&<p className="fb-empty">No receiver registrations waiting for review.</p>}</section><section className="fb-panel"><h2>Donation records</h2>{donations.map(d=><div className="fb-review" key={d.id}><div><b>{d.description}</b><p>{d.donor} · {d.quantity} meals</p></div><select value={d.status} onChange={e=>updateDonation(d.id,e.target.value)}><option>Available</option><option>Assigned</option><option>Collected</option><option>In transit</option><option>Delivered</option></select></div>)}</section></> :
      session.role==='donor' ? <><div className="fb-portal-actions"><button className="fb-primary" onClick={()=>setPage('donate')}><Plus size={16}/> List food donation</button></div><section className="fb-panel"><h2>My donations</h2>{myDonations.map(d=><div className="fb-review" key={d.id}><div><b>{d.description}</b><p>{d.quantity} meals · {d.category} · Safe until {d.expiry}</p></div><span className="fb-state">{d.status}</span></div>)}{myDonations.length===0&&<p className="fb-empty">You have not listed any donations yet.</p>}</section></> :
      <><div className="fb-verification-banner">{myUser?.verified?<><ShieldCheck/> Your organisation is verified. You can now submit food requirements.</>:<><Clock3/> Your registration is awaiting admin verification. You can view the homepage, but food requests remain locked until approval.</>}</div>{myUser?.verified&&<button className="fb-primary" onClick={()=>setPage('request')}>Request food support</button>}<section className="fb-panel"><h2>My food requirements</h2>{myRequests.map(r=><div className="fb-review" key={r.id}><div><b>{r.meals} meals requested</b><p>{r.people} people · Needed by {r.requiredBy}</p></div><span className="fb-state">{r.status}</span></div>)}{myRequests.length===0&&<p className="fb-empty">No food requirements submitted yet.</p>}</section></>}
    </main>}

    {page==='donate' && session?.role==='donor' && <main className="fb-auth-wrap"><section className="fb-auth-card"><button className="fb-back" onClick={()=>setPage('portal')}>← Back to portal</button><h1>List surplus food</h1><form className="fb-form" onSubmit={submitDonation}><label>Food description<input required value={food.description} onChange={e=>setFood({...food,description:e.target.value})}/></label><div className="fb-two"><label>Meals available<input type="number" min="1" required value={food.quantity} onChange={e=>setFood({...food,quantity:e.target.value})}/></label><label>Food type<select value={food.category} onChange={e=>setFood({...food,category:e.target.value})}><option>Vegetarian</option><option>Non-vegetarian</option><option>Packaged food</option></select></label></div><label>Consume / pickup deadline<input type="datetime-local" required value={food.expiry} onChange={e=>setFood({...food,expiry:e.target.value})}/></label><button className="fb-primary fb-full">Publish donation</button></form></section></main>}

    {page==='request' && session?.role==='receiver' && myUser?.verified && <main className="fb-auth-wrap"><section className="fb-auth-card"><button className="fb-back" onClick={()=>setPage('portal')}>← Back to portal</button><h1>Request food support</h1><form className="fb-form" onSubmit={submitNeed}><label>Number of people requiring food<input type="number" min="1" required value={need.people} onChange={e=>setNeed({...need,people:e.target.value})}/></label><label>Meals required<input type="number" min="1" required value={need.meals} onChange={e=>setNeed({...need,meals:e.target.value})}/></label><label>Required by<input type="datetime-local" required value={need.requiredBy} onChange={e=>setNeed({...need,requiredBy:e.target.value})}/></label><label>Additional details<textarea value={need.notes} onChange={e=>setNeed({...need,notes:e.target.value})}/></label><button className="fb-primary fb-full">Submit food requirement</button></form></section></main>}

    {notice&&<div className="fb-toast"><CheckCircle2 size={17}/>{notice}<button onClick={()=>setNotice('')}><X size={15}/></button></div>}
    <footer className="fb-footer">© 2026 FoodBridge · Share food. Share hope. <span>Impact statistics update from recorded app activity.</span></footer>
  </div>;
}
createRoot(document.getElementById('root')).render(<App/>);
