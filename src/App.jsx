import React, { useEffect, useMemo, useState } from 'react'
import { Link, NavLink, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  Activity, ArrowRight, BookOpen, CalendarDays, CheckCircle2, ChevronRight, Download,
  FileImage, FileText, HeartPulse, Info, LayoutDashboard, LogIn, LogOut, Menu, Search,
  ShieldCheck, Sparkles, Stethoscope, UploadCloud, Users, X, ExternalLink, Plus, Pencil,
  Trash2, Eye, Filter, Leaf, Clock3, Globe2, Mail, LockKeyhole
} from 'lucide-react'
import { supabase, isConfigured } from './lib/supabase'
import { months, starterCelebrations, resourceTypes, fallbackTips } from './data'

const monthNow = () => Number(new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Manila',month:'numeric'}).format(new Date()))
const yearNow = () => new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Manila',year:'numeric'}).format(new Date())
const img = {
  hero:'https://images.unsplash.com/photo-1505751172876-fa1923c5c528?auto=format&fit=crop&w=1400&q=85',
  heart:'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=900&q=80',
  nutrition:'https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&fit=crop&w=900&q=80',
  community:'https://images.unsplash.com/photo-1559757175-0eb30cd8c063?auto=format&fit=crop&w=900&q=80'
}
const iconFor = t => t==='Tarpaulin'?FileImage:t==='Tri-Fold Brochure'?BookOpen:FileText
const monthName = n => months[Number(n)-1] || 'Month'
const safeUrl = value => { try { const u = new URL(value); return ['http:','https:'].includes(u.protocol) ? u.href : null } catch { return null } }


function App() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const [celebrations, setCelebrations] = useState([]);
  const [resources, setResources] = useState([]);
  const [articles, setArticles] = useState([]);

  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');

  const location = useLocation();

  // Check the current login session
  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
    });

    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
    });

    return () => subscription.unsubscribe();
  }, []);

  // Load the signed-in user's profile
  useEffect(() => {
    if (!supabase) {
      setProfile(null);
      setIsAdmin(false);
      return;
    }

    if (!session?.user) {
      setProfile(null);
      setIsAdmin(false);
      return;
    }

    let active = true;

    (async () => {
      const { data: p } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .maybeSingle();

      if (!active) return;

      setProfile(p);
      setIsAdmin(session.user.app_metadata?.role === 'admin');

      await supabase.from('profiles').upsert({
        id: session.user.id,
        full_name:
          session.user.user_metadata?.full_name ||
          session.user.user_metadata?.name ||
          '',
        email: session.user.email,
        avatar_url:
          session.user.user_metadata?.avatar_url ||
          session.user.user_metadata?.picture ||
          null,
        last_login_at: new Date().toISOString()
      }, { onConflict: 'id' });

      await supabase.from('login_activity').insert({
        user_id: session.user.id,
        method: 'Google',
        status: 'Success'
      });
    })();

    return () => {
      active = false;
    };
  }, [session]);

  // Load celebrations, resources, and articles
  const refresh = async () => {
    if (!supabase) {
      setCelebrations([]);
      setResources([]);
      setArticles([]);
      return;
    }

    const [c, r, a] = await Promise.all([
      supabase
        .from('celebrations')
        .select('*')
        .order('month')
        .order('title'),

      supabase
        .from('resources')
        .select('*')
        .order('created_at', { ascending: false }),

      supabase
        .from('articles')
        .select('*')
        .order('created_at', { ascending: false })
    ]);

    setCelebrations(c.data || []);
    setResources(r.data || []);
    setArticles(a.data || []);
  };

  // Load website content when the app opens
  useEffect(() => {
    refresh().finally(() => setLoading(false));
  }, []);

  // Automatically hide notifications
  useEffect(() => {
    if (notice) {
      const t = setTimeout(() => setNotice(''), 4200);
      return () => clearTimeout(t);
    }
  }, [notice]);

  // Google sign in
  const signIn = async () => {
    if (!supabase) {
      setNotice('Connect your Supabase project first. See SETUP.md.');
      return;
    }

    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin
      }
    });

    if (error) setNotice(error.message);
  };

  // Sign out
  const signOut = async () => {
    await supabase?.auth.signOut();
    setNotice('You have signed out.');
  };

  const adminOk = isAdmin;

  return (
    <div className="app-shell">

      <Header
        session={session}
        profile={profile}
        admin={adminOk}
        signIn={signIn}
        signOut={signOut}
      />

      {notice && (
        <div className="toast" role="status">
          {notice}
          <button onClick={() => setNotice('')}>
            <X size={16} />
          </button>
        </div>
      )}

      {!isConfigured && (
        <div className="setup-banner">
          <Info size={16} />
          Preview mode: connect Supabase to enable Google sign-in, live content, uploads, and administration.
        </div>
      )}

      <Routes>
        <Route
          path="/"
          element={
            <Home
              celebrations={celebrations}
              resources={resources}
              articles={articles}
            />
          }
        />

        <Route
          path="/celebrations"
          element={
            <Celebrations celebrations={celebrations} />
          }
        />

        <Route
          path="/celebrations/:id"
          element={
            <CelebrationDetail
              celebrations={celebrations}
              resources={resources}
              articles={articles}
            />
          }
        />

        <Route
          path="/resources"
          element={
            <Resources
              resources={resources}
              celebrations={celebrations}
            />
          }
        />

        <Route
          path="/resources/:id"
          element={
            <ResourceDetail resources={resources} />
          }
        />

        <Route
          path="/information"
          element={
            <Information articles={articles} />
          }
        />

        <Route path="/about" element={<About />} />

        <Route path="/privacy" element={<Privacy />} />

        <Route
          path="/admin/*"
          element={
            adminOk ? (
              <Admin
                celebrations={celebrations}
                resources={resources}
                articles={articles}
                refresh={refresh}
                setNotice={setNotice}
              />
            ) : (
              <AdminGate
                session={session}
                signIn={signIn}
              />
            )
          }
        />

        <Route path="*" element={<NotFound />} />
      </Routes>

      <Footer />

    </div>
  );
}

function Header({session,profile,admin,signIn,signOut}){
 const [open,setOpen]=useState(false)
 const nav=[['Home','/'],['Monthly Celebrations','/celebrations'],['Health Resources','/resources'],['Health Information','/information'],['About Us','/about']]
 return <header className="site-header"><div className="nav-wrap">
  <Link to="/" className="brand"><span className="brand-mark"><HeartPulse size={24}/></span><span>Health<span>Connect</span><small>HEALTH AWARENESS RESOURCE CENTER</small></span></Link>
  <button className="mobile-menu" onClick={()=>setOpen(!open)} aria-label="Toggle navigation">{open?<X/>:<Menu/>}</button>
  <nav className={open?'nav-links open':'nav-links'}>{nav.map(([n,p])=><NavLink key={p} to={p} onClick={()=>setOpen(false)} end={p==='/'}>{n}</NavLink>)}</nav>
  <div className="nav-actions">{admin&&<Link className="admin-link" to="/admin"><LayoutDashboard size={16}/> Admin</Link>}
  
{session ? (
  <div className="user-chip">
    {profile?.avatar_url || session.user.user_metadata?.avatar_url ? (
      <img
        src={profile?.avatar_url || session.user.user_metadata?.avatar_url}
        alt="Profile"
        className="user-avatar"
      />
    ) : (
      <span className="avatar-letter">
        {(session.user.email || "U")[0].toUpperCase()}
      </span>
    )}

    <div className="user-details">
      <strong>
        {session.user.user_metadata?.full_name ||
          session.user.user_metadata?.name ||
          "User"}
      </strong>
      <small>{session.user.email}</small>
    </div>

    <button onClick={signOut} title="Sign out" className="sign-out-btn">
      <LogOut size={15} />
      Sign out
    </button>
  </div>
) : (
  <button className="btn btn-primary btn-small" onClick={signIn}>
    <LogIn size={16} /> Sign in
  </button>
)}

  </div>
 </div></header>
}
function Footer(){return <footer className="footer"><div className="container footer-grid">
 <div><Link to="/" className="brand footer-brand"><span className="brand-mark"><HeartPulse/></span><span>Health<span>Connect</span><small>HEALTH AWARENESS RESOURCE CENTER</small></span></Link><p>Accessible health information and ready-to-use resources for healthier, more informed communities.</p></div>
 <div><h4>Explore</h4><Link to="/celebrations">Monthly Celebrations</Link><Link to="/resources">Health Resources</Link><Link to="/information">Health Information</Link><Link to="/about">About Us</Link></div>
 <div><h4>Trusted health sources</h4><a href="https://www.who.int/" target="_blank" rel="noreferrer">World Health Organization <ExternalLink size={13}/></a><a href="https://doh.gov.ph/" target="_blank" rel="noreferrer">Department of Health Philippines <ExternalLink size={13}/></a><a href="https://www.cdc.gov/" target="_blank" rel="noreferrer">Centers for Disease Control <ExternalLink size={13}/></a><Link to="/privacy">Privacy Policy</Link></div>
 </div><div className="container footer-bottom"><span>© {yearNow()} HealthConnect. For educational use.</span><span>Connecting Communities Through Health Awareness.</span></div></footer>}
function PageIntro({eyebrow,title,desc}){return <div className="page-intro"><span className="eyebrow">{eyebrow}</span><h1>{title}</h1><p>{desc}</p></div>}
function Home({celebrations,resources,articles}){
 const month=monthNow(), year=yearNow()
 const live=celebrations.filter(c=>Number(c.month)===month), shown=live.length?live:starterCelebrations.filter(c=>c.month===month)
 const featured=shown[0], monthResources=resources.filter(r=>Number(r.month||r.celebrations?.month)===month || (r.celebration_id&&live.some(c=>c.id===r.celebration_id)))
 const featuredResources=monthResources.length?monthResources.slice(0,3):[]
 const [search,setSearch]=useState('')
 const navigate=useNavigate()
 const searchGo=e=>{e.preventDefault();navigate('/resources?q='+encodeURIComponent(search))}
 return <>
 <section className="hero"><div className="hero-bg" style={{backgroundImage:`linear-gradient(90deg,rgba(8,38,75,.93),rgba(8,57,94,.73),rgba(8,57,94,.15)),url(${img.hero})`}}/>
  <div className="container hero-content"><div className="hero-copy"><span className="hero-kicker"><span/> YOUR COMMUNITY HEALTH RESOURCE</span><h1>Better health begins<br/>with <em>awareness.</em></h1><p>Connecting Communities Through Health Awareness. Discover trusted health information and ready-to-use materials for every monthly health celebration.</p><div className="hero-buttons"><Link to="/celebrations" className="btn btn-light">Explore celebrations <ArrowRight size={17}/></Link><Link to="/resources" className="btn btn-outline-light">Browse resources</Link></div><div className="hero-trust"><span><ShieldCheck size={16}/> Educational resources</span><span><HeartPulse size={16}/> Community focused</span></div></div>
  <div className="hero-side-card"><div className="side-card-icon"><Activity/></div><span className="eyebrow">THIS MONTH · {year}</span><h3>{monthName(month)}</h3><p>{featured?.title||'Your monthly health awareness guide'}</p><Link to="/celebrations" className="text-link">Explore this month <ArrowRight size={15}/></Link></div>
 </div></section>
 <section className="container quick-search"><form onSubmit={searchGo}><Search size={20}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search celebrations, health topics, tarpaulins, brochures, flyers..."/><button className="btn btn-primary">Search</button></form></section>
 <section className="section container"><div className="section-heading"><div><span className="eyebrow">YOUR MONTHLY GUIDE</span><h2>{monthName(month)} Health Focus</h2><p>Explore the health observances and materials featured this month.</p></div><Link to="/celebrations" className="text-link">View all months <ArrowRight size={16}/></Link></div>
 <div className="month-feature"><div className="month-feature-art"><img src={img.heart} alt="Healthcare professional supporting patient"/><div className="month-badge"><CalendarDays size={17}/><span>{monthName(month)} {year}</span></div></div><div className="month-feature-copy"><span className="eyebrow">FEATURED CELEBRATION</span><h3>{featured?.title||`Health awareness in ${monthName(month)}`}</h3><p>{featured?.description||'Discover health information and awareness resources selected for this month.'}</p><Link to="/celebrations" className="btn btn-primary">Explore celebration <ArrowRight size={16}/></Link></div></div>
 </section>
 <section className="section section-soft"><div className="container"><div className="section-heading"><div><span className="eyebrow">MADE FOR YOUR COMMUNITY</span><h2>Explore health resources</h2><p>Practical materials to help share health awareness wherever it matters.</p></div><Link to="/resources" className="text-link">Resource library <ArrowRight size={16}/></Link></div>
 <div className="resource-category-grid">{resourceTypes.map((t,i)=>{const Icon=iconFor(t);return <Link className="category-card" to={'/resources?type='+encodeURIComponent(t)} key={t}><div className={'category-icon tone-'+i}><Icon size={25}/></div><div><h3>{t==='Tri-Fold Brochure'?'Tri-Fold Brochures':t==='Tarpaulin'?'Health Tarpaulins':'Health Flyers'}</h3><p>{['Large-format awareness designs for events, schools, and community spaces.','Easy-to-read three-panel guides for sharing essential health information.','Compact, engaging materials for quick health reminders and campaigns.'][i]}</p><span className="text-link">Browse resources <ArrowRight size={15}/></span></div></Link>})}</div>
 </div></section>
 <section className="section container"><div className="section-heading"><div><span className="eyebrow">THIS MONTH'S MATERIALS</span><h2>Ready to share and print</h2><p>Resources uploaded for {monthName(month)} appear here automatically.</p></div></div>
 {featuredResources.length?<div className="resource-grid">{featuredResources.map(r=><ResourceCard key={r.id} r={r}/>)}</div>:<div className="empty-state"><div className="empty-icon"><FileText/></div><h3>New resources are on the way</h3><p>There are no published materials for {monthName(month)} yet. Browse the library for other available resources.</p><Link to="/resources" className="btn btn-secondary">Explore resource library</Link></div>}
 </section>
 <section className="section section-blue"><div className="container why-grid"><div><span className="eyebrow">WHY HEALTHCONNECT?</span><h2>Health knowledge should be easy to access.</h2><p>We bring helpful information and practical awareness materials together in one convenient place.</p><Link to="/about" className="btn btn-light">Learn about us <ArrowRight size={16}/></Link></div><div className="benefit-grid">{[['Accessible information','Clear health education for everyone.',BookOpen],['Free resources','Useful materials for schools and communities.',HeartPulse],['Editable designs','Canva links when editable versions are available.',Pencil],['Print-ready files','Downloadable formats for sharing and printing.',Download]] .map(([t,d,I])=><div className="benefit" key={t}><I size={21}/><h3>{t}</h3><p>{d}</p></div>)}</div></div></section>
 </>
}

function Celebrations({ celebrations }) {
  const data = celebrations.length ? celebrations : starterCelebrations;

  return (
    <main className="container page">
      <PageIntro
        eyebrow="A YEAR OF WELLNESS"
        title="Monthly Health Celebrations"
        desc="Explore health observances throughout the year and discover ways to support healthier communities."
      />

      <div className="archive-note">
        <CalendarDays />
        <span>
          Browse all twelve months. Featured content on the homepage
          updates automatically using the current Philippine date.
        </span>
      </div>

      <div className="celebration-grid">
        {months.map((month, index) => {
          const list = data.filter(
            celebration => Number(celebration.month) === index + 1
          );

          return (
            <div className="month-card" key={month}>
              <div className="month-card-top">
                <span className="month-number">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span>{month}</span>
              </div>

              {list.length > 0 ? (
                list.map(celebration => (
                  <div
                    className="celebration-item"
                    key={celebration.id || celebration.title}
                  >
                    <h3>{celebration.title}</h3>

                    <p>{celebration.description}</p>

                    <Link
                      to={
                        celebration.id
                          ? `/celebrations/${celebration.id}`
                          : '/celebrations'
                      }
                      className="text-link"
                    >
                      View Details
                      <ArrowRight size={16} />
                    </Link>
                  </div>
                ))
              ) : (
                <div className="month-empty">
                  <span>More awareness topics coming soon</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </main>
  );
}



function CelebrationDetail({ celebrations, resources, articles }) {
  const { id } = useParams();

  // Use database celebrations or starter celebrations
  const data = celebrations.length
    ? celebrations
    : starterCelebrations;

  // Find the selected celebration
  const c = data.find(x => String(x.id) === id);

  // Show a message if the celebration cannot be found
  if (!c) {
    return (
      <main className="container page">
        <PageIntro
          eyebrow="HEALTH CELEBRATION"
          title="Celebration details"
          desc="This celebration could not be found."
        />

        <Link to="/celebrations" className="back-link">
          ← All celebrations
        </Link>
      </main>
    );
  }

  // Find resources connected to this celebration
  const related = resources.filter(
    r => r.celebration_id === c.id && r.is_published === true
  );

  // Find related articles, if available
  const relatedArticles = articles.filter(
    a => a.celebration_id === c.id
  );

  return (
    <main className="container page">

      <Link to="/celebrations" className="back-link">
        ← All celebrations
      </Link>

      <PageIntro
        eyebrow={`${monthName(c.month)} · ${c.date_label || ''}`}
        title={c.title}
        desc={c.description}
      />

      {c.image_url && (
        <div className="celebration-banner">
          <img src={c.image_url} alt={c.title} />
        </div>
      )}

      <div className="article-layout">

        <article className="prose-card">

          <h2>About this celebration</h2>

          <p>
            {c.overview || c.description}
          </p>

          <h3>Why it matters</h3>

          <p>
            {c.importance ||
              'Awareness helps individuals and communities understand health concerns, recognize reliable information, and seek appropriate support.'}
          </p>

          <h3>Prevention and health tips</h3>

          <ul>
            <li>
              Use trusted health information from recognized health organizations.
            </li>
            <li>
              Discuss personal health concerns with a qualified health professional.
            </li>
            <li>
              Share respectful, evidence-based information with your community.
            </li>
          </ul>

          <p className="disclaimer">
            Educational information only; it does not replace professional medical advice.
          </p>

        </article>

        <aside className="sidebar-card">

          <h3>Related Resources</h3>

          {related.length > 0 ? (
            related.map(r => (
              <Link
                to={`/resources/${r.id}`}
                className="side-resource"
                key={r.id}
              >
                {r.title}
                <ChevronRight size={16} />
              </Link>
            ))
          ) : (
            <p>No resources have been published yet.</p>
          )}

          <h3>Related Health Information</h3>

          {relatedArticles.length > 0 ? (
            relatedArticles.map(a => (
              <div className="side-resource" key={a.id}>
                {a.title}
              </div>
            ))
          ) : (
            <p>No related articles have been published yet.</p>
          )}

          <h3>Trusted Sources</h3>

          <a
            href="https://www.who.int/health-topics"
            target="_blank"
            rel="noreferrer"
          >
            WHO Health Topics ↗
          </a>

          <a
            href="https://doh.gov.ph/"
            target="_blank"
            rel="noreferrer"
          >
            Philippine DOH ↗
          </a>

        </aside>

      </div>

    </main>
  );
}


function Resources({resources,celebrations}){const [q,setQ]=useState(new URLSearchParams(window.location.search).get('q')||''),[type,setType]=useState(new URLSearchParams(window.location.search).get('type')||'All'),[month,setMonth]=useState('All'),[format,setFormat]=useState('All');const filtered=resources.filter(r=>(!q||`${r.title} ${r.description} ${r.celebrations?.title}`.toLowerCase().includes(q.toLowerCase()))&&(type==='All'||r.category===type)&&(month==='All'||Number(r.month||r.celebrations?.month)===Number(month))&&(format==='All'||(format==='PDF'?!!r.pdf_path:!!r.image_path)));return <main className="container page"><PageIntro eyebrow="DOWNLOAD · CUSTOMIZE · SHARE" title="Health Resource Library" desc="Find downloadable and editable awareness materials for schools, organizations, and communities."/><div className="filter-panel"><div className="search-field"><Search/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search resources..."/></div><select value={type} onChange={e=>setType(e.target.value)}><option>All</option>{resourceTypes.map(t=><option key={t}>{t}</option>)}</select><select value={month} onChange={e=>setMonth(e.target.value)}><option value="All">All months</option>{months.map((m,i)=><option value={i+1} key={m}>{m}</option>)}</select><select value={format} onChange={e=>setFormat(e.target.value)}><option value="All">Any format</option><option value="PDF">PDF available</option><option value="Image">Image available</option></select></div>{filtered.length?<div className="resource-grid">{filtered.map(r=><ResourceCard r={r} key={r.id}/>)}</div>:<div className="empty-state"><div className="empty-icon"><Filter/></div><h3>No matching resources</h3><p>Try a different search term or adjust your filters. New materials appear here after an administrator publishes them.</p><button className="btn btn-secondary" onClick={()=>{setQ('');setType('All');setMonth('All');setFormat('All')}}>Clear filters</button></div>}</main>}
function ResourceCard({r}){const Icon=iconFor(r.category);return <article className="resource-card"><Link to={`/resources/${r.id}`} className="resource-thumb">{r.preview_url?<img src={r.preview_url} alt={r.title}/>:<div className="thumb-placeholder"><Icon size={42}/><span>{r.category}</span></div>}<span className="resource-month">{monthName(r.month||r.celebrations?.month)}</span></Link><div className="resource-card-body"><span className="resource-type">{r.category}</span><h3><Link to={`/resources/${r.id}`}>{r.title}</Link></h3><p>{r.description||'Health awareness resource ready to preview and share.'}</p><Link to={`/resources/${r.id}`} className="text-link">View resource <ArrowRight size={15}/></Link></div></article>}
function ResourceDetail({resources}){const {id}=useParams(),r=resources.find(x=>x.id===id);if(!r)return <main className="container page"><PageIntro eyebrow="RESOURCE DETAILS" title="Resource not found" desc="This resource may have been removed or is not published."/></main>;return <main className="container page"><Link to="/resources" className="back-link">← Resource library</Link><PageIntro eyebrow={r.category} title={r.title} desc={r.description||'Preview, download, or open the editable design if available.'}/><div className="resource-detail">
<div className="resource-preview">
  {r.category === 'Tri-Fold Brochure' ? (
    <div className="brochure-images">
      {r.image_url && (
        <div className="brochure-side">
          <h4>Front Design</h4>
          <img src={r.image_url} alt={`${r.title} - Front`} />
        </div>
      )}

      {r.back_image_url && (
        <div className="brochure-side">
          <h4>Back Design</h4>
          <img src={r.back_image_url} alt={`${r.title} - Back`} />
        </div>
      )}

      {!r.image_url && !r.back_image_url && (
        <div className="thumb-placeholder">
          <FileText size={60} />
          <span>Brochure images not available</span>
        </div>
      )}
    </div>
  ) : (
    r.preview_url ? (
      <img src={r.preview_url} alt={r.title} />
    ) : (
      <div className="thumb-placeholder">
        <FileText size={60} />
        <span>Preview not available</span>
      </div>
    )
  )}
</div>
<div className="resource-meta"><span className="eyebrow">RESOURCE INFORMATION</span><h3>Ready for your next awareness activity</h3><dl><dt>Category</dt><dd>{r.category}</dd><dt>Celebration</dt><dd>{r.celebrations?.title||'General health awareness'}</dd><dt>Month</dt><dd>{monthName(r.month||r.celebrations?.month)}</dd><dt>Specifications</dt><dd>{r.specifications||'See the uploaded file for print specifications.'}</dd></dl><div className="download-actions">{r.canva_url&&safeUrl(r.canva_url)?<a className="btn btn-primary" href={safeUrl(r.canva_url)} target="_blank" rel="noreferrer"><Pencil size={16}/> Edit in Canva</a>:<button className="btn btn-disabled" disabled>Editable version coming soon</button>}
{r.image_url && (
  <a className="btn btn-secondary" href={r.image_url} target="_blank" rel="noreferrer" download>
    <Download size={16}/>
    {r.category === 'Tri-Fold Brochure' ? 'Download Front Image' : 'Download Image'}
  </a>
)}

{r.category === 'Tri-Fold Brochure' && r.back_image_url && (
  <a className="btn btn-secondary" href={r.back_image_url} target="_blank" rel="noreferrer" download>
    <Download size={16}/>
    Download Back Image
  </a>
)}
{r.pdf_url&&<a className="btn btn-secondary" href={r.pdf_url} target="_blank" rel="noreferrer" download><FileText size={16}/> Download PDF</a>}</div></div></div></main>}
function Information({articles}){return <main className="container page"><PageIntro eyebrow="LEARN · PREVENT · TAKE ACTION" title="Health Information" desc="Understand health topics through clear, accessible educational articles and trusted references."/><div className="info-disclaimer"><Info/> Health information on this platform is for general educational purposes and does not replace diagnosis, treatment, or advice from a qualified health professional.</div>{articles.length?<div className="article-grid">{articles.map(a=><article className="info-card" key={a.id}><span className="eyebrow">{a.topic||'HEALTH EDUCATION'}</span><h3>{a.title}</h3><p>{a.summary||a.content?.slice(0,180)}</p>{a.source_url&&<a href={a.source_url} target="_blank" rel="noreferrer" className="text-link">Read trusted source <ExternalLink size={14}/></a>}</article>)}</div>:<div className="empty-state"><div className="empty-icon"><Stethoscope/></div><h3>Health articles are being prepared</h3><p>Health education articles added by the administrator will appear here.</p></div>}<h2 className="subheading">Trusted health organizations</h2><div className="source-grid"><a href="https://www.who.int/" target="_blank" rel="noreferrer"><Globe2/>World Health Organization<ExternalLink size={14}/></a><a href="https://doh.gov.ph/" target="_blank" rel="noreferrer"><HeartPulse/>Department of Health Philippines<ExternalLink size={14}/></a><a href="https://www.cdc.gov/" target="_blank" rel="noreferrer"><ShieldCheck/>Centers for Disease Control and Prevention<ExternalLink size={14}/></a></div></main>}
function About(){return <main className="container page"><PageIntro eyebrow="OUR PURPOSE" title="About HealthConnect" desc="Connecting communities with accessible health education and practical awareness materials."/><div className="about-hero"><div><span className="eyebrow">HEALTHIER COMMUNITIES, TOGETHER</span><h2>Knowledge is a powerful first step toward better health.</h2><p>HealthConnect is a digital information and resource platform designed to promote health awareness by providing accessible educational information and ready-to-use promotional materials for monthly health celebrations. Through downloadable and editable tarpaulins, tri-fold brochures, and flyers, the platform aims to support schools, students, teachers, organizations, and communities in spreading reliable health information.</p></div><img src={img.community} alt="Community health education"/></div><div className="mission-grid"><div><HeartPulse/><h3>Mission</h3><p>Make understandable health information and practical awareness resources easier to access and share.</p></div><div><Sparkles/><h3>Vision</h3><p>Communities that are informed, empowered, and active in promoting health and well-being.</p></div><div><Users/><h3>Intended users</h3><p>Students, teachers, schools, organizations, health advocates, and the general public.</p></div></div></main>}
function Privacy(){return <main className="container page"><PageIntro eyebrow="YOUR INFORMATION" title="Privacy Policy" desc="A brief explanation of how HealthConnect handles account information."/><article className="prose-card"><h2>Information collected</h2><p>If you sign in with Google, HealthConnect receives your name, email address, profile image (if provided), and authentication identity from the sign-in provider. The platform may record registration and last-login timestamps and login events.</p><h3>Why it is collected</h3><p>Account details help provide sign-in, maintain a user profile, protect administrative access, and allow authorized administrators to review account and login activity.</p><h3>Data protection</h3><p>Authentication is handled by Supabase and Google. HealthConnect does not store Google passwords or OAuth secrets. Database access is restricted using backend policies. Administrators should only access information needed to manage the platform.</p><h3>Your choices</h3><p>You may sign out at any time. For account-related privacy requests, contact the platform administrator. Do not submit sensitive medical information through this website.</p></article></main>}
function AdminGate({session,signIn}){return <main className="container page admin-gate"><div className="admin-gate-card"><div className="admin-lock"><LockKeyhole/></div><h1>Administrator access</h1><p>This area is restricted to the designated HealthConnect administrator. Sign in with the authorized Google account.</p>{session?<p className="muted">Your current account does not have administrator privileges.</p>:<button className="btn btn-primary" onClick={signIn}><LogIn size={16}/> Sign in with Google</button>}<Link to="/" className="text-link">Return to homepage</Link></div></main>}
function Admin({celebrations,resources,articles,refresh,setNotice}){const [tab,setTab]=useState('Overview'),[editing,setEditing]=useState(null),[busy,setBusy]=useState(false)
 const tabs=['Overview','Celebrations','Tarpaulins','Tri-Fold Brochures','Flyers','Health Information','User Management','Login Activity','Admin Activity Log']
 const counts=[['Celebrations',celebrations.length],['Tarpaulins',resources.filter(r=>r.category==='Tarpaulin').length],['Brochures',resources.filter(r=>r.category==='Tri-Fold Brochure').length],['Flyers',resources.filter(r=>r.category==='Flyer').length],['Articles',articles.length]]
 const category=tab==='Tarpaulins'?'Tarpaulin':tab==='Tri-Fold Brochures'?'Tri-Fold Brochure':tab==='Flyers'?'Flyer':null
 const deleteItem=async(table,id)=>{if(!confirm('Delete this item? This cannot be undone.'))return;const {error}=await supabase.from(table).delete().eq('id',id);if(error)setNotice(error.message);else{setNotice('Item deleted.');refresh()}}
 const save=async(e)=>{e.preventDefault();setBusy(true);const fd=new FormData(e.currentTarget);const kind=editing?.kind|| (tab==='Celebrations'?'celebration':category?'resource':'article');let payload={}
 if(kind==='celebration')payload={title:fd.get('title'),month:Number(fd.get('month')),date_label:fd.get('date_label'),description:fd.get('description'),overview:fd.get('overview'),importance:fd.get('importance')}
 if(kind==='resource')payload={title:fd.get('title'),category:fd.get('category'),month:Number(fd.get('month')),celebration_id:fd.get('celebration_id')||null,description:fd.get('description'),canva_url:fd.get('canva_url'),specifications:fd.get('specifications'),is_published:fd.get('is_published')==='on'}
 if(kind==='article')payload={title:fd.get('title'),topic:fd.get('topic'),summary:fd.get('summary'),content:fd.get('content'),source_url:fd.get('source_url')}
 try{
  let table=kind==='celebration'?'celebrations':kind==='resource'?'resources':'articles'
  const {data,error}=editing?.id?await supabase.from(table).update(payload).eq('id',editing.id).select().single():await supabase.from(table).insert(payload).select().single()
  if(error)throw error

if (kind === 'resource' && data?.id) {
  const uploads = [
    ['preview_file', 'previews', 'preview_url', 'preview_path'],
    ['image_file', 'resource-files', 'image_url', 'image_path'],
    ['pdf_file', 'resource-files', 'pdf_url', 'pdf_path'],
    ['back_image_file', 'resource-files', 'back_image_url', 'back_image_path']
  ];

  for (const [field, bucket, urlColumn, pathColumn] of uploads) {
    const f = fd.get(field);

    if (f && f.size) {
      const path = `${data.id}/${Date.now()}-${f.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;

      const up = await supabase.storage
        .from(bucket)
        .upload(path, f, { upsert: true });

      if (up.error) throw up.error;

      const { data: pub } = supabase.storage
        .from(bucket)
        .getPublicUrl(path);

      const { error: updateError } = await supabase
        .from('resources')
        .update({
          [urlColumn]: pub.publicUrl,
          [pathColumn]: path
        })
        .eq('id', data.id);

      if (updateError) throw updateError;
    }
  }
}
  setNotice('Changes saved successfully.');setEditing(null);refresh()
 }catch(err){setNotice(err.message||'Unable to save changes.')}finally{setBusy(false)}
 }
 const openNew=()=>setEditing({kind:tab==='Celebrations'?'celebration':category?'resource':'article'})
 return <main className="container page admin-page"><div className="admin-heading"><div><span className="eyebrow">CONTROL CENTER</span><h1>Administrator Dashboard</h1><p>Manage celebrations, awareness resources, and health information.</p></div><span className="admin-status"><span/> Admin session active</span></div>
 <div className="admin-layout"><aside className="admin-sidebar">{tabs.map(t=><button key={t} className={tab===t?'active':''} onClick={()=>{setTab(t);setEditing(null)}}>{t==='Overview'?<LayoutDashboard size={17}/>:t==='User Management'?<Users size={17}/>:t==='Login Activity'?<LogIn size={17}/>:t==='Admin Activity Log'?<Clock3 size={17}/>:<FileText size={17}/>}<span>{t}</span></button>)}</aside><section className="admin-main">
 {tab==='Overview'?<><h2>Overview</h2><p className="muted">A quick view of your published platform content.</p><div className="stats-grid">{counts.map(([t,n])=><div className="stat-card" key={t}><span>{t}</span><strong>{n}</strong></div>)}</div><div className="admin-tip"><ShieldCheck/><div><b>Secure administrator access</b><p>Admin role is verified from Supabase Auth app metadata. Do not grant admin access through a public profile field.</p></div></div></>:
 ['Celebrations','Tarpaulins','Tri-Fold Brochures','Flyers','Health Information'].includes(tab)?<><div className="admin-section-title"><div><h2>{tab}</h2><p className="muted">Add, update, and remove {tab.toLowerCase()}.</p></div><button className="btn btn-primary btn-small" onClick={openNew}><Plus size={16}/> Add new</button></div>
 {editing?<form className="editor-form" onSubmit={save}><div className="editor-head"><h3>{editing.id?'Edit':'Add'} {editing.kind}</h3><button type="button" className="icon-button" onClick={()=>setEditing(null)}><X/></button></div>
 <label>Title<input name="title" defaultValue={editing.title||''} required/></label>
 {editing.kind==='celebration'?<><label>Month<select name="month" defaultValue={editing.month||monthNow()}>{months.map((m,i)=><option value={i+1} key={m}>{m}</option>)}</select></label><label>Date or duration<input name="date_label" defaultValue={editing.date_label||''} placeholder="e.g. October / October 1–31"/></label><label>Short description<textarea name="description" defaultValue={editing.description||''}/></label><label>Overview<textarea name="overview" defaultValue={editing.overview||''}/></label><label>Importance<textarea name="importance" defaultValue={editing.importance||''}/></label></>:
 editing.kind==='resource'?<><label>Category<select name="category" defaultValue={editing.category||category||'Tarpaulin'}>{resourceTypes.map(t=><option key={t}>{t}</option>)}</select></label><label>Month<select name="month" defaultValue={editing.month||monthNow()}>{months.map((m,i)=><option value={i+1} key={m}>{m}</option>)}</select></label><label>Related celebration<select name="celebration_id" defaultValue={editing.celebration_id||''}><option value="">No linked celebration</option>{celebrations.map(c=><option value={c.id} key={c.id}>{c.title}</option>)}</select></label><label>Description<textarea name="description" defaultValue={editing.description||''}/></label><label>Print specifications<input name="specifications" defaultValue={editing.specifications||''} placeholder="e.g. A4 landscape, 3 equal panels"/></label><label>Canva editable URL<input name="canva_url" type="url" defaultValue={editing.canva_url||''}/></label><label>Preview image<input name="preview_file" type="file" accept="image/png,image/jpeg"/></label><label>
  Front Image (PNG/JPG)
  <input
    name="image_file"
    type="file"
    accept="image/png,image/jpeg"
  />
</label>

{(editing.category || category) === 'Tri-Fold Brochure' && (
  <label>
    Back Image (PNG/JPG)
    <input
      name="back_image_file"
      type="file"
      accept="image/png,image/jpeg"
    />
  </label>
)}<label>Print-ready PDF<input name="pdf_file" type="file" accept="application/pdf"/></label><label className="check-label"><input type="checkbox" name="is_published" defaultChecked={editing.is_published!==false}/> Publish this resource</label></>:
 <><label>Topic<input name="topic" defaultValue={editing.topic||''}/></label><label>Summary<textarea name="summary" defaultValue={editing.summary||''}/></label><label>Article content<textarea name="content" rows="7" defaultValue={editing.content||''}/></label><label>Trusted source URL<input name="source_url" type="url" defaultValue={editing.source_url||''}/></label></>}
 <div className="form-actions"><button type="button" className="btn btn-secondary" onClick={()=>setEditing(null)}>Cancel</button><button className="btn btn-primary" disabled={busy}>{busy?'Saving...':'Save changes'}</button></div></form>:
 <div className="admin-list">{(tab==='Celebrations'?celebrations:category?resources.filter(r=>r.category===category):articles).map(item=><div className="admin-row" key={item.id}><div><b>{item.title}</b><small>{tab==='Celebrations'?monthName(item.month):category?`${item.category} · ${monthName(item.month)}`:item.topic}</small></div><div className="row-actions"><button className="icon-button" title="Edit" onClick={()=>setEditing({...item,kind:tab==='Celebrations'?'celebration':category?'resource':'article'})}><Pencil size={16}/></button><button className="icon-button danger" title="Delete" onClick={()=>deleteItem(tab==='Celebrations'?'celebrations':category?'resources':'articles',item.id)}><Trash2 size={16}/></button></div></div>)}{!(tab==='Celebrations'?celebrations:category?resources.filter(r=>r.category===category):articles).length&&<p className="empty-admin">Nothing here yet. Use “Add new” to create your first item.</p>}</div>}</>:
 tab==='User Management'?<UserTable/>:tab==='Login Activity'?<ActivityTable table="login_activity"/>:<ActivityTable table="admin_activity_log"/>}
 </section></div></main>
}

function UserTable() {
  const [rows, setRows] = useState([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchUsers = async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Unable to load users:', error.message);
      } else {
        setRows(data || []);
      }

      setLoading(false);
    };

    fetchUsers();
  }, []);

  const filteredUsers = rows.filter(r =>
    `${r.full_name || ''} ${r.email || ''}`
      .toLowerCase()
      .includes(q.toLowerCase())
  );

  return (
    <>
      <h2>User Management</h2>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon"><Users size={22} /></div>
          <div>
            <span>Total Registered Users</span>
            <h3>{rows.length}</h3>
          </div>
        </div>
      </div>

      <div className="search-field admin-search">
        <Search />
        <input
          value={q}
          onChange={e => setQ(e.target.value)}
          placeholder="Search by name or email"
        />
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>User</th>
              <th>Email</th>
              <th>Role</th>
              <th>Registered</th>
              <th>Last Login</th>
              <th>Status</th>
            </tr>
          </thead>

          <tbody>
            {loading ? (
              <tr>
                <td colSpan="6">Loading users...</td>
              </tr>
            ) : filteredUsers.length === 0 ? (
              <tr>
                <td colSpan="6">
                  No registered users found.
                </td>
              </tr>
            ) : (
              filteredUsers.map(r => (
                <tr key={r.id}>
                  <td>{r.full_name || '—'}</td>
                  <td>{r.email || '—'}</td>
                  <td>{r.role || 'User'}</td>
                  <td>
                    {r.created_at
                      ? new Date(r.created_at).toLocaleDateString()
                      : '—'}
                  </td>
                  <td>
                    {r.last_login_at
                      ? new Date(r.last_login_at).toLocaleString()
                      : '—'}
                  </td>
                  <td>
                    {r.is_active === false ? 'Inactive' : 'Active'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
function ActivityTable({table}){const [rows,setRows]=useState([]);useEffect(()=>{supabase.from(table).select('*').order('created_at',{ascending:false}).limit(100).then(({data})=>setRows(data||[]))},[table]);return <><h2>{table==='login_activity'?'Login Activity':'Admin Activity Log'}</h2><div className="table-wrap"><table><thead><tr>{(table==='login_activity'?['User ID','Method','Status','Date / time']:['Action','Entity','Entity ID','Date / time']).map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{rows.map(r=><tr key={r.id}>{table==='login_activity'?<><td>{r.user_id}</td><td>{r.method}</td><td>{r.status}</td><td>{new Date(r.created_at).toLocaleString()}</td></>:<><td>{r.action}</td><td>{r.entity_type}</td><td>{r.entity_id||'—'}</td><td>{new Date(r.created_at).toLocaleString()}</td></>}</tr>)}</tbody></table></div></>}
function NotFound(){return <main className="container page"><PageIntro eyebrow="PAGE NOT FOUND" title="We couldn't find that page" desc="The page may have moved or the link may be incorrect."/><Link to="/" className="btn btn-primary">Return home</Link></main>}
export default App;
