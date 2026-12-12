'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

type AlekaRole = 'tier1' | 'tier2'

type AdminUser = {
  username: string
  role: AlekaRole
}

type Tier2Admin = {
  id: string
  username: string
  role: 'tier2'
  created_by: string
  created_at: string
}

type MenuItem = {
  id: string
  category: 'meat' | 'fasting'
  name: string
  price: string
  beu_url: string
  thumbnail_url: string | null
  sort_order: number
  created_at: string
}

type NewsfeedPost = {
  id: string
  title: string
  body: string
  image_url: string | null
  author: string
  created_at: string
  updated_at: string
}

type AdminReview = {
  id: string
  index: number
  name: string
  review: string
  is_hidden: boolean
  created_at: string
}

type AnalyticsResponse = {
  range: '24h' | '7d' | '30d' | 'all'
  totals: {
    totalVisits: number
    uniqueVisitors: number
    totalDishClicks: number
    totalOrders: number
    beuOrders: number
    callOrders: number
    generalBeuOrders: number
    generalCallOrders: number
    conversionRate: number
  }
  dishBreakdown: {
    dish_name: string
    category: string | null
    clicks: number
    beu_orders: number
    call_orders: number
    total_orders: number
  }[]
  dailyTrend: {
    date: string
    visits: number
    dish_clicks: number
    orders: number
  }[]
  recentEvents: {
    id: number
    event_type: 'visit' | 'dish_click' | 'order_beu' | 'order_call'
    dish_name: string | null
    category: string | null
    created_at: string
  }[]
}

type DashboardTab = 'analytics' | 'newsfeed' | 'menu' | 'reviews' | 'admins'

const DEFAULT_BEU_URL = 'https://share.beudelivery.com/Dlej9703oHKmM0NrKR6J'

function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: 'Africa/Addis_Ababa',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso))
  } catch {
    return iso
  }
}

function formatEventLabel(type: 'visit' | 'dish_click' | 'order_beu' | 'order_call'): string {
  switch (type) {
    case 'visit':
      return 'Site Visit'
    case 'dish_click':
      return 'Dish Click'
    case 'order_beu':
      return 'BEU Order Click'
    case 'order_call':
      return 'Call Order Click'
  }
}

export default function AlekaPage() {
  const [authLoading, setAuthLoading] = useState(true)
  const [user, setUser] = useState<AdminUser | null>(null)

  const [loginUsername, setLoginUsername] = useState('')
  const [loginPassword, setLoginPassword] = useState('')
  const [loginBusy, setLoginBusy] = useState(false)
  const [loginError, setLoginError] = useState<string | null>(null)

  const [activeTab, setActiveTab] = useState<DashboardTab>('newsfeed')
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  // Newsfeed state
  const [posts, setPosts] = useState<NewsfeedPost[]>([])
  const [postsLoading, setPostsLoading] = useState(false)
  const [newPostTitle, setNewPostTitle] = useState('')
  const [newPostBody, setNewPostBody] = useState('')
  const [newPostFile, setNewPostFile] = useState<File | null>(null)
  const [newPostPreview, setNewPostPreview] = useState<string | null>(null)
  const [postBusy, setPostBusy] = useState(false)
  const newFileInputRef = useRef<HTMLInputElement | null>(null)

  const [editingPostId, setEditingPostId] = useState<string | null>(null)
  const [editPostTitle, setEditPostTitle] = useState('')
  const [editPostBody, setEditPostBody] = useState('')
  const [editPostFile, setEditPostFile] = useState<File | null>(null)
  const [editPostPreview, setEditPostPreview] = useState<string | null>(null)
  const [editRemoveImage, setEditRemoveImage] = useState(false)

  // Menu state (with per-dish thumbnail upload)
  const [menuItems, setMenuItems] = useState<MenuItem[]>([])
  const [menuLoading, setMenuLoading] = useState(false)
  const [menuCategoryFilter, setMenuCategoryFilter] = useState<'meat' | 'fasting'>('meat')
  const [newDishCategory, setNewDishCategory] = useState<'meat' | 'fasting'>('meat')
  const [newDishName, setNewDishName] = useState('')
  const [newDishPrice, setNewDishPrice] = useState('')
  const [newDishBeuUrl, setNewDishBeuUrl] = useState('')
  const [newDishFile, setNewDishFile] = useState<File | null>(null)
  const [newDishPreview, setNewDishPreview] = useState<string | null>(null)
  const newDishFileInputRef = useRef<HTMLInputElement | null>(null)
  const [menuBusy, setMenuBusy] = useState(false)

  const [editingDishId, setEditingDishId] = useState<string | null>(null)
  const [editDishCategory, setEditDishCategory] = useState<'meat' | 'fasting'>('meat')
  const [editDishName, setEditDishName] = useState('')
  const [editDishPrice, setEditDishPrice] = useState('')
  const [editDishBeuUrl, setEditDishBeuUrl] = useState('')
  const [editDishFile, setEditDishFile] = useState<File | null>(null)
  const [editDishPreview, setEditDishPreview] = useState<string | null>(null)
  const [editRemoveThumbnail, setEditRemoveThumbnail] = useState(false)

  // Reviews state
  const [reviews, setReviews] = useState<AdminReview[]>([])
  const [reviewsLoading, setReviewsLoading] = useState(false)
  const [reviewFilter, setReviewFilter] = useState<'all' | 'visible' | 'hidden'>('all')
  const [reviewBusyId, setReviewBusyId] = useState<string | null>(null)

  // Analytics state (Tier 1)
  const [analyticsRange, setAnalyticsRange] = useState<'24h' | '7d' | '30d' | 'all'>('30d')
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null)
  const [analyticsLoading, setAnalyticsLoading] = useState(false)

  // Tier 2 Admins state (Tier 1)
  const [admins, setAdmins] = useState<Tier2Admin[]>([])
  const [adminsLoading, setAdminsLoading] = useState(false)
  const [newAdminUsername, setNewAdminUsername] = useState('')
  const [newAdminPassword, setNewAdminPassword] = useState('')
  const [adminBusy, setAdminBusy] = useState(false)

  const notify = useCallback((type: 'ok' | 'err', text: string) => {
    setBanner({ type, text })
  }, [])

  const loadPosts = useCallback(async () => {
    setPostsLoading(true)
    try {
      const res = await fetch('/api/newsfeed', { cache: 'no-store' })
      const data = await res.json().catch(() => null)
      if (res.ok && Array.isArray(data?.posts)) {
        setPosts(data.posts)
      }
    } finally {
      setPostsLoading(false)
    }
  }, [])

  const loadMenu = useCallback(async () => {
    setMenuLoading(true)
    try {
      const res = await fetch('/api/menu', { cache: 'no-store' })
      const data = await res.json().catch(() => null)
      if (res.ok && Array.isArray(data?.items)) {
        setMenuItems(data.items)
      }
    } finally {
      setMenuLoading(false)
    }
  }, [])

  const loadReviews = useCallback(async () => {
    setReviewsLoading(true)
    try {
      const res = await fetch('/api/reviews?includeHidden=1', { cache: 'no-store' })
      const data = await res.json().catch(() => null)
      if (res.ok && Array.isArray(data?.reviews)) {
        setReviews(data.reviews)
      }
    } finally {
      setReviewsLoading(false)
    }
  }, [])

  const loadAnalytics = useCallback(async (range: '24h' | '7d' | '30d' | 'all') => {
    setAnalyticsLoading(true)
    try {
      const res = await fetch(`/api/analytics?range=${range}`, { cache: 'no-store' })
      const data = await res.json().catch(() => null)
      if (res.ok && data?.totals) {
        setAnalytics(data as AnalyticsResponse)
      }
    } finally {
      setAnalyticsLoading(false)
    }
  }, [])

  const loadAdmins = useCallback(async () => {
    setAdminsLoading(true)
    try {
      const res = await fetch('/api/aleka/admins', { cache: 'no-store' })
      const data = await res.json().catch(() => null)
      if (res.ok && Array.isArray(data?.admins)) {
        setAdmins(data.admins)
      }
    } finally {
      setAdminsLoading(false)
    }
  }, [])

  useEffect(() => {
    fetch('/api/aleka/auth', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : { authenticated: false, user: null }))
      .then((data) => {
        if (data?.authenticated && data?.user) {
          setUser(data.user)
          setActiveTab(data.user.role === 'tier1' ? 'analytics' : 'newsfeed')
        }
      })
      .catch(() => {})
      .finally(() => setAuthLoading(false))
  }, [])

  useEffect(() => {
    if (!user) return
    loadPosts()
    loadMenu()
    loadReviews()
    if (user.role === 'tier1') {
      loadAnalytics(analyticsRange)
      loadAdmins()
    }
  }, [user, loadPosts, loadMenu, loadReviews, loadAnalytics, loadAdmins, analyticsRange])

  useEffect(() => {
    if (!newPostFile) {
      setNewPostPreview(null)
      return
    }
    const url = URL.createObjectURL(newPostFile)
    setNewPostPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [newPostFile])

  useEffect(() => {
    if (!editPostFile) {
      setEditPostPreview(null)
      return
    }
    const url = URL.createObjectURL(editPostFile)
    setEditPostPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [editPostFile])

  useEffect(() => {
    if (!newDishFile) {
      setNewDishPreview(null)
      return
    }
    const url = URL.createObjectURL(newDishFile)
    setNewDishPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [newDishFile])

  useEffect(() => {
    if (!editDishFile) {
      setEditDishPreview(null)
      return
    }
    const url = URL.createObjectURL(editDishFile)
    setEditDishPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [editDishFile])

  const handleLogin = async (event: React.FormEvent) => {
    event.preventDefault()
    if (loginBusy) return
    setLoginBusy(true)
    setLoginError(null)
    try {
      const res = await fetch('/api/aleka/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: loginUsername, password: loginPassword }),
      })
      const data = await res.json().catch(() => null)
      if (res.ok && data?.authenticated && data?.user) {
        setUser(data.user)
        setActiveTab(data.user.role === 'tier1' ? 'analytics' : 'newsfeed')
        setLoginPassword('')
        setBanner(null)
      } else {
        setLoginError(data?.error || 'Invalid credentials.')
      }
    } catch {
      setLoginError('Network error. Please try again.')
    } finally {
      setLoginBusy(false)
    }
  }

  const handleLogout = async () => {
    await fetch('/api/aleka/auth', { method: 'DELETE' }).catch(() => {})
    setUser(null)
    setAnalytics(null)
    setAdmins([])
    setBanner(null)
  }

  // --- Newsfeed Handlers ---
  const handleCreatePost = async (event: React.FormEvent) => {
    event.preventDefault()
    if (postBusy) return
    setPostBusy(true)
    setBanner(null)
    try {
      const formData = new FormData()
      formData.append('title', newPostTitle)
      formData.append('body', newPostBody)
      if (newPostFile) {
        formData.append('image', newPostFile)
      }

      const res = await fetch('/api/newsfeed', {
        method: 'POST',
        body: formData,
      })
      const data = await res.json().catch(() => null)
      if (res.ok && Array.isArray(data?.posts)) {
        setPosts(data.posts)
        setNewPostTitle('')
        setNewPostBody('')
        setNewPostFile(null)
        if (newFileInputRef.current) newFileInputRef.current.value = ''
        notify('ok', 'Newsfeed post published.')
      } else {
        notify('err', data?.error || 'Could not publish post.')
      }
    } catch {
      notify('err', 'Network error while publishing post.')
    } finally {
      setPostBusy(false)
    }
  }

  const startEditPost = (post: NewsfeedPost) => {
    setEditingPostId(post.id)
    setEditPostTitle(post.title)
    setEditPostBody(post.body)
    setEditPostFile(null)
    setEditRemoveImage(false)
  }

  const cancelEditPost = () => {
    setEditingPostId(null)
    setEditPostTitle('')
    setEditPostBody('')
    setEditPostFile(null)
    setEditRemoveImage(false)
  }

  const handleSavePostEdit = async (event: React.FormEvent, id: string) => {
    event.preventDefault()
    if (postBusy) return
    setPostBusy(true)
    setBanner(null)
    try {
      const formData = new FormData()
      formData.append('id', id)
      formData.append('title', editPostTitle)
      formData.append('body', editPostBody)
      if (editPostFile) {
        formData.append('image', editPostFile)
      } else if (editRemoveImage) {
        formData.append('remove_image', 'true')
      }

      const res = await fetch('/api/newsfeed', {
        method: 'PATCH',
        body: formData,
      })
      const data = await res.json().catch(() => null)
      if (res.ok && Array.isArray(data?.posts)) {
        setPosts(data.posts)
        cancelEditPost()
        notify('ok', 'Post updated.')
      } else {
        notify('err', data?.error || 'Could not update post.')
      }
    } catch {
      notify('err', 'Network error while updating post.')
    } finally {
      setPostBusy(false)
    }
  }

  const handleDeletePost = async (id: string) => {
    if (postBusy || !window.confirm('Delete this newsfeed post?')) return
    setPostBusy(true)
    setBanner(null)
    try {
      const res = await fetch('/api/newsfeed', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      })
      const data = await res.json().catch(() => null)
      if (res.ok && Array.isArray(data?.posts)) {
        setPosts(data.posts)
        if (editingPostId === id) cancelEditPost()
        notify('ok', 'Post deleted.')
      } else {
        notify('err', data?.error || 'Could not delete post.')
      }
    } catch {
      notify('err', 'Network error while deleting post.')
    } finally {
      setPostBusy(false)
    }
  }

  // --- Menu Handlers (with Thumbnail Upload) ---
  const handleAddDish = async (event: React.FormEvent) => {
    event.preventDefault()
    if (menuBusy) return
    setMenuBusy(true)
    setBanner(null)
    try {
      const formData = new FormData()
      formData.append('category', newDishCategory)
      formData.append('name', newDishName)
      formData.append('price', newDishPrice)
      formData.append('beu_url', newDishBeuUrl.trim() || DEFAULT_BEU_URL)
      if (newDishFile) {
        formData.append('thumbnail', newDishFile)
      }

      const res = await fetch('/api/menu', {
        method: 'POST',
        body: formData,
      })
      const data = await res.json().catch(() => null)
      if (res.ok && Array.isArray(data?.items)) {
        setMenuItems(data.items)
        setMenuCategoryFilter(newDishCategory)
        setNewDishName('')
        setNewDishPrice('')
        setNewDishBeuUrl('')
        setNewDishFile(null)
        if (newDishFileInputRef.current) newDishFileInputRef.current.value = ''
        notify('ok', 'Dish added to menu.')
      } else {
        notify('err', data?.error || 'Could not add dish.')
      }
    } catch {
      notify('err', 'Network error while adding dish.')
    } finally {
      setMenuBusy(false)
    }
  }

  const startEditDish = (item: MenuItem) => {
    setEditingDishId(item.id)
    setEditDishCategory(item.category)
    setEditDishName(item.name)
    setEditDishPrice(item.price)
    setEditDishBeuUrl(item.beu_url)
    setEditDishFile(null)
    setEditRemoveThumbnail(false)
  }

  const cancelEditDish = () => {
    setEditingDishId(null)
    setEditDishFile(null)
    setEditRemoveThumbnail(false)
  }

  const handleSaveDishEdit = async (event: React.FormEvent, id: string) => {
    event.preventDefault()
    if (menuBusy) return
    setMenuBusy(true)
    setBanner(null)
    try {
      const formData = new FormData()
      formData.append('id', id)
      formData.append('category', editDishCategory)
      formData.append('name', editDishName)
      formData.append('price', editDishPrice)
      formData.append('beu_url', editDishBeuUrl.trim() || DEFAULT_BEU_URL)
      if (editDishFile) {
        formData.append('thumbnail', editDishFile)
      } else if (editRemoveThumbnail) {
        formData.append('remove_thumbnail', 'true')
      }

      const res = await fetch('/api/menu', {
        method: 'PATCH',
        body: formData,
      })
      const data = await res.json().catch(() => null)
      if (res.ok && Array.isArray(data?.items)) {
        setMenuItems(data.items)
        cancelEditDish()
        notify('ok', 'Dish updated.')
      } else {
        notify('err', data?.error || 'Could not update dish.')
      }
    } catch {
      notify('err', 'Network error while updating dish.')
    } finally {
      setMenuBusy(false)
    }
  }

  const handleDeleteDish = async (item: MenuItem) => {
    if (menuBusy || !window.confirm(`Remove "${item.name}" from the menu?`)) return
    setMenuBusy(true)
    setBanner(null)
    try {
      const res = await fetch('/api/menu', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: item.id }),
      })
      const data = await res.json().catch(() => null)
      if (res.ok && Array.isArray(data?.items)) {
        setMenuItems(data.items)
        if (editingDishId === item.id) cancelEditDish()
        notify('ok', 'Dish removed.')
      } else {
        notify('err', data?.error || 'Could not remove dish.')
      }
    } catch {
      notify('err', 'Network error while removing dish.')
    } finally {
      setMenuBusy(false)
    }
  }

  // --- Review Moderation Handler ---
  const handleToggleReviewVisibility = async (review: AdminReview) => {
    if (reviewBusyId) return
    setReviewBusyId(review.id)
    setBanner(null)
    try {
      const res = await fetch('/api/reviews', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: review.id, is_hidden: !review.is_hidden }),
      })
      const data = await res.json().catch(() => null)
      if (res.ok && Array.isArray(data?.reviews)) {
        setReviews(data.reviews)
        notify(
          'ok',
          review.is_hidden
            ? `Review by ${review.name} is now visible.`
            : `Review by ${review.name} is now hidden.`
        )
      } else {
        notify('err', data?.error || 'Could not update review visibility.')
      }
    } catch {
      notify('err', 'Network error while moderating review.')
    } finally {
      setReviewBusyId(null)
    }
  }

  // --- Tier 2 Admin Handlers ---
  const handleCreateTier2Admin = async (event: React.FormEvent) => {
    event.preventDefault()
    if (adminBusy) return
    setAdminBusy(true)
    setBanner(null)
    try {
      const res = await fetch('/api/aleka/admins', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: newAdminUsername,
          password: newAdminPassword,
        }),
      })
      const data = await res.json().catch(() => null)
      if (res.ok && Array.isArray(data?.admins)) {
        setAdmins(data.admins)
        setNewAdminUsername('')
        setNewAdminPassword('')
        notify('ok', 'Tier 2 admin appointed.')
      } else {
        notify('err', data?.error || 'Could not appoint admin.')
      }
    } catch {
      notify('err', 'Network error while appointing admin.')
    } finally {
      setAdminBusy(false)
    }
  }

  const handleRemoveTier2Admin = async (admin: Tier2Admin) => {
    if (adminBusy || !window.confirm(`Revoke access for Tier 2 admin "${admin.username}"?`)) {
      return
    }
    setAdminBusy(true)
    setBanner(null)
    try {
      const res = await fetch('/api/aleka/admins', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: admin.id }),
      })
      const data = await res.json().catch(() => null)
      if (res.ok && Array.isArray(data?.admins)) {
        setAdmins(data.admins)
        notify('ok', `Removed admin "${admin.username}".`)
      } else {
        notify('err', data?.error || 'Could not remove admin.')
      }
    } catch {
      notify('err', 'Network error while removing admin.')
    } finally {
      setAdminBusy(false)
    }
  }

  if (authLoading) {
    return (
      <div className="aleka-login-wrap">
        <div className="aleka-login-card">
          <p className="aleka-muted">Checking session...</p>
        </div>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="aleka-login-wrap">
        <form className="aleka-login-card" onSubmit={handleLogin}>
          <span className="aleka-eyebrow">GUCHEL MA&apos;ED · ALEKA</span>
          <h1>Admin Portal</h1>
          <p className="aleka-muted">Sign in with your Tier 1 or Tier 2 credentials.</p>

          <label className="aleka-field">
            <span>Username</span>
            <input
              type="text"
              autoComplete="username"
              value={loginUsername}
              onChange={(e) => setLoginUsername(e.target.value)}
              required
            />
          </label>

          <label className="aleka-field">
            <span>Password</span>
            <input
              type="password"
              autoComplete="current-password"
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
              required
            />
          </label>

          {loginError && <p className="aleka-banner is-err">{loginError}</p>}

          <button type="submit" className="aleka-btn is-primary" disabled={loginBusy}>
            {loginBusy ? 'Signing in...' : 'Sign In'}
          </button>

          <a className="aleka-back-link" href="/">
            ← Back to Public Site
          </a>
        </form>
      </div>
    )
  }

  const isTier1 = user.role === 'tier1'
  const filteredMenu = menuItems.filter((item) => item.category === menuCategoryFilter)
  const filteredReviews = reviews.filter((r) => {
    if (reviewFilter === 'visible') return !r.is_hidden
    if (reviewFilter === 'hidden') return r.is_hidden
    return true
  })

  const maxDailyValue =
    analytics?.dailyTrend.reduce(
      (max, d) => Math.max(max, d.visits, d.dish_clicks, d.orders),
      1
    ) ?? 1

  return (
    <div className="aleka-container">
      <header className="aleka-topbar">
        <div className="aleka-topbar-left">
          <span className="aleka-eyebrow">GUCHEL MA&apos;ED · CONTROL ROOM</span>
          <h1>Aleka Dashboard</h1>
        </div>

        <div className="aleka-topbar-right">
          <span className={`aleka-role-badge ${isTier1 ? 'is-tier1' : 'is-tier2'}`}>
            {isTier1 ? 'Tier 1 · Head Admin' : 'Tier 2 · Editor'} ({user.username})
          </span>
          <a className="aleka-btn" href="/" target="_blank" rel="noreferrer">
            View Site ↗
          </a>
          <button type="button" className="aleka-btn is-danger" onClick={handleLogout}>
            Sign Out
          </button>
        </div>
      </header>

      <nav className="aleka-tabs" aria-label="Admin sections">
        {isTier1 && (
          <button
            type="button"
            className={`aleka-tab${activeTab === 'analytics' ? ' is-active' : ''}`}
            onClick={() => setActiveTab('analytics')}
          >
            Crowd Analytics
          </button>
        )}
        <button
          type="button"
          className={`aleka-tab${activeTab === 'newsfeed' ? ' is-active' : ''}`}
          onClick={() => setActiveTab('newsfeed')}
        >
          Newsfeed ({posts.length})
        </button>
        <button
          type="button"
          className={`aleka-tab${activeTab === 'menu' ? ' is-active' : ''}`}
          onClick={() => setActiveTab('menu')}
        >
          Menu &amp; Prices ({menuItems.length})
        </button>
        <button
          type="button"
          className={`aleka-tab${activeTab === 'reviews' ? ' is-active' : ''}`}
          onClick={() => setActiveTab('reviews')}
        >
          Reviews ({reviews.length})
        </button>
        {isTier1 && (
          <button
            type="button"
            className={`aleka-tab${activeTab === 'admins' ? ' is-active' : ''}`}
            onClick={() => setActiveTab('admins')}
          >
            Tier 2 Admins ({admins.length})
          </button>
        )}
      </nav>

      {banner && (
        <div className={`aleka-banner ${banner.type === 'ok' ? 'is-ok' : 'is-err'}`}>
          <span>{banner.text}</span>
          <button type="button" onClick={() => setBanner(null)} aria-label="Dismiss">
            ×
          </button>
        </div>
      )}

      {/* === CROWD ANALYTICS (TIER 1 ONLY) === */}
      {isTier1 && activeTab === 'analytics' && (
        <section className="aleka-section">
          <div className="aleka-section-head">
            <div>
              <h2>Crowd Data &amp; Orders</h2>
              <p className="aleka-muted">
                Orders count every click on BEU Delivery or Call buttons.
              </p>
            </div>
            <div className="aleka-pill-group">
              {(['24h', '7d', '30d', 'all'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  className={`aleka-pill${analyticsRange === r ? ' is-active' : ''}`}
                  onClick={() => setAnalyticsRange(r)}
                >
                  {r === 'all' ? 'All Time' : r.toUpperCase()}
                </button>
              ))}
              <button
                type="button"
                className="aleka-pill"
                onClick={() => loadAnalytics(analyticsRange)}
                disabled={analyticsLoading}
              >
                {analyticsLoading ? '...' : 'Refresh'}
              </button>
            </div>
          </div>

          {analyticsLoading && !analytics ? (
            <p className="aleka-muted">Loading analytics...</p>
          ) : analytics ? (
            <>
              <div className="aleka-kpi-grid">
                <div className="aleka-kpi-card">
                  <span>Site Visits</span>
                  <strong>{analytics.totals.totalVisits.toLocaleString()}</strong>
                  <small>{analytics.totals.uniqueVisitors.toLocaleString()} unique visitors</small>
                </div>
                <div className="aleka-kpi-card">
                  <span>Dish Clicks</span>
                  <strong>{analytics.totals.totalDishClicks.toLocaleString()}</strong>
                  <small>Menu items opened</small>
                </div>
                <div className="aleka-kpi-card is-highlight">
                  <span>Total Orders</span>
                  <strong>{analytics.totals.totalOrders.toLocaleString()}</strong>
                  <small>
                    BEU: {analytics.totals.beuOrders} · Call: {analytics.totals.callOrders}
                  </small>
                </div>
                <div className="aleka-kpi-card">
                  <span>Order Rate</span>
                  <strong>{analytics.totals.conversionRate}%</strong>
                  <small>Orders per visit</small>
                </div>
              </div>

              {(analytics.totals.generalBeuOrders > 0 ||
                analytics.totals.generalCallOrders > 0) && (
                <p className="aleka-muted aleka-note">
                  General page-level order clicks (header, menu CTA, or contact section): BEU{' '}
                  <strong>{analytics.totals.generalBeuOrders}</strong> · Call{' '}
                  <strong>{analytics.totals.generalCallOrders}</strong>
                </p>
              )}

              <div className="aleka-panel">
                <h3>Daily Activity (Addis Ababa Time)</h3>
                {analytics.dailyTrend.length === 0 ? (
                  <p className="aleka-muted">No traffic recorded in this time range yet.</p>
                ) : (
                  <div className="aleka-trend-list">
                    {analytics.dailyTrend.map((day) => (
                      <div className="aleka-trend-row" key={day.date}>
                        <span className="aleka-trend-date">{day.date}</span>
                        <div className="aleka-trend-bars">
                          <div
                            className="aleka-bar is-visit"
                            style={{ width: `${Math.max(2, (day.visits / maxDailyValue) * 100)}%` }}
                            title={`${day.visits} visits`}
                          />
                          <div
                            className="aleka-bar is-order"
                            style={{ width: `${day.orders > 0 ? Math.max(2, (day.orders / maxDailyValue) * 100) : 0}%` }}
                            title={`${day.orders} orders`}
                          />
                        </div>
                        <span className="aleka-trend-counts">
                          {day.visits}v · {day.dish_clicks}c · <b>{day.orders}o</b>
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="aleka-panel">
                <h3>Performance by Dish</h3>
                {analytics.dishBreakdown.length === 0 ? (
                  <p className="aleka-muted">No dish clicks recorded yet.</p>
                ) : (
                  <div className="aleka-table-wrap">
                    <table className="aleka-table">
                      <thead>
                        <tr>
                          <th>Dish</th>
                          <th>Category</th>
                          <th>Clicks</th>
                          <th>BEU Orders</th>
                          <th>Call Orders</th>
                          <th>Total Orders</th>
                        </tr>
                      </thead>
                      <tbody>
                        {analytics.dishBreakdown.map((dish) => (
                          <tr key={dish.dish_name}>
                            <td>
                              <strong>{dish.dish_name}</strong>
                            </td>
                            <td>
                              {dish.category === 'meat'
                                ? 'የፍስክ'
                                : dish.category === 'fasting'
                                  ? 'የጾም'
                                  : '—'}
                            </td>
                            <td>{dish.clicks}</td>
                            <td>{dish.beu_orders}</td>
                            <td>{dish.call_orders}</td>
                            <td>
                              <strong>{dish.total_orders}</strong>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="aleka-panel">
                <h3>Recent Activity (Latest 25)</h3>
                {analytics.recentEvents.length === 0 ? (
                  <p className="aleka-muted">No events recorded yet.</p>
                ) : (
                  <ul className="aleka-event-list">
                    {analytics.recentEvents.map((ev) => (
                      <li key={ev.id}>
                        <span className={`aleka-event-tag is-${ev.event_type}`}>
                          {formatEventLabel(ev.event_type)}
                        </span>
                        <span className="aleka-event-dish">{ev.dish_name || 'General page'}</span>
                        <span className="aleka-event-time">{formatDateTime(ev.created_at)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          ) : (
            <p className="aleka-muted">Unable to load analytics.</p>
          )}
        </section>
      )}

      {/* === NEWSFEED (TIER 1 & TIER 2) === */}
      {activeTab === 'newsfeed' && (
        <section className="aleka-section">
          <div className="aleka-split-grid">
            <form className="aleka-panel aleka-form" onSubmit={handleCreatePost}>
              <h2>Publish to Newsfeed</h2>
              <p className="aleka-muted">
                Appears in the ምን አዲስ? glass panel on the homepage.
              </p>

              <label className="aleka-field">
                <span>Title (optional)</span>
                <input
                  type="text"
                  value={newPostTitle}
                  onChange={(e) => setNewPostTitle(e.target.value)}
                  placeholder="e.g., የዛሬ ልዩ ማዕድ"
                  maxLength={140}
                />
              </label>

              <label className="aleka-field">
                <span>Post Text</span>
                <textarea
                  rows={4}
                  value={newPostBody}
                  onChange={(e) => setNewPostBody(e.target.value)}
                  placeholder="Write an announcement, daily special, or update..."
                  maxLength={2000}
                />
              </label>

              <label className="aleka-field">
                <span>Photo (optional, max 5 MB · stored in Vercel Blob)</span>
                <input
                  ref={newFileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                  onChange={(e) => setNewPostFile(e.target.files?.[0] ?? null)}
                />
              </label>

              {newPostPreview && (
                <div className="aleka-img-preview">
                  <img src={newPostPreview} alt="Upload preview" />
                  <button
                    type="button"
                    className="aleka-btn"
                    onClick={() => {
                      setNewPostFile(null)
                      if (newFileInputRef.current) newFileInputRef.current.value = ''
                    }}
                  >
                    Clear Photo
                  </button>
                </div>
              )}

              <button type="submit" className="aleka-btn is-primary" disabled={postBusy}>
                {postBusy ? 'Publishing...' : 'Publish Post'}
              </button>
            </form>

            <div className="aleka-panel">
              <h2>Published Posts ({posts.length})</h2>
              {postsLoading && posts.length === 0 ? (
                <p className="aleka-muted">Loading posts...</p>
              ) : posts.length === 0 ? (
                <p className="aleka-muted">No newsfeed posts yet.</p>
              ) : (
                <div className="aleka-stack">
                  {posts.map((post) => {
                    const isEditing = editingPostId === post.id
                    return (
                      <article className="aleka-item-card" key={post.id}>
                        {isEditing ? (
                          <form
                            className="aleka-form"
                            onSubmit={(e) => handleSavePostEdit(e, post.id)}
                          >
                            <label className="aleka-field">
                              <span>Title</span>
                              <input
                                type="text"
                                value={editPostTitle}
                                onChange={(e) => setEditPostTitle(e.target.value)}
                                maxLength={140}
                              />
                            </label>

                            <label className="aleka-field">
                              <span>Text</span>
                              <textarea
                                rows={3}
                                value={editPostBody}
                                onChange={(e) => setEditPostBody(e.target.value)}
                                maxLength={2000}
                              />
                            </label>

                            <label className="aleka-field">
                              <span>Replace Photo (optional)</span>
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                                onChange={(e) => {
                                  const f = e.target.files?.[0] ?? null
                                  setEditPostFile(f)
                                  if (f) setEditRemoveImage(false)
                                }}
                              />
                            </label>

                            {editPostPreview ? (
                              <div className="aleka-img-preview">
                                <img src={editPostPreview} alt="New preview" />
                              </div>
                            ) : (
                              post.image_url &&
                              !editRemoveImage && (
                                <div className="aleka-img-preview">
                                  <img src={post.image_url} alt={post.title || 'Post'} />
                                  <button
                                    type="button"
                                    className="aleka-btn is-danger"
                                    onClick={() => setEditRemoveImage(true)}
                                  >
                                    Remove Current Photo
                                  </button>
                                </div>
                              )
                            )}

                            <div className="aleka-row-actions">
                              <button
                                type="submit"
                                className="aleka-btn is-primary"
                                disabled={postBusy}
                              >
                                {postBusy ? 'Saving...' : 'Save Changes'}
                              </button>
                              <button
                                type="button"
                                className="aleka-btn"
                                onClick={cancelEditPost}
                                disabled={postBusy}
                              >
                                Cancel
                              </button>
                            </div>
                          </form>
                        ) : (
                          <>
                            {post.image_url && (
                              <img
                                className="aleka-post-img"
                                src={post.image_url}
                                alt={post.title || 'Newsfeed photo'}
                              />
                            )}
                            {post.title && <h3>{post.title}</h3>}
                            {post.body && <p className="aleka-post-body">{post.body}</p>}
                            <div className="aleka-item-foot">
                              <small>
                                By {post.author} · {formatDateTime(post.created_at)}
                              </small>
                              <div className="aleka-row-actions">
                                <button
                                  type="button"
                                  className="aleka-btn"
                                  onClick={() => startEditPost(post)}
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  className="aleka-btn is-danger"
                                  onClick={() => handleDeletePost(post.id)}
                                  disabled={postBusy}
                                >
                                  Delete
                                </button>
                              </div>
                            </div>
                          </>
                        )}
                      </article>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* === MENU & PRICES (TIER 1 & TIER 2) === */}
      {activeTab === 'menu' && (
        <section className="aleka-section">
          <div className="aleka-split-grid">
            <form className="aleka-panel aleka-form" onSubmit={handleAddDish}>
              <h2>Add New Dish</h2>
              <p className="aleka-muted">
                Upload a per-dish thumbnail for desktop hover, mobile rows, and the order popup.
                Dishes without a photo use the fork &amp; plate icon.
              </p>

              <label className="aleka-field">
                <span>Category</span>
                <select
                  value={newDishCategory}
                  onChange={(e) => setNewDishCategory(e.target.value as 'meat' | 'fasting')}
                >
                  <option value="meat">የፍስክ (Meat)</option>
                  <option value="fasting">የጾም (Fasting)</option>
                </select>
              </label>

              <label className="aleka-field">
                <span>Dish Name</span>
                <input
                  type="text"
                  value={newDishName}
                  onChange={(e) => setNewDishName(e.target.value)}
                  placeholder="e.g., ሽሮ በሰላጣ"
                  required
                  maxLength={120}
                />
              </label>

              <label className="aleka-field">
                <span>Price</span>
                <input
                  type="text"
                  value={newDishPrice}
                  onChange={(e) => setNewDishPrice(e.target.value)}
                  placeholder="e.g., 450 ብር"
                  required
                  maxLength={40}
                />
              </label>

              <label className="aleka-field">
                <span>BEU Delivery Link (optional — defaults to main store)</span>
                <input
                  type="url"
                  value={newDishBeuUrl}
                  onChange={(e) => setNewDishBeuUrl(e.target.value)}
                  placeholder="https://share.beudelivery.com/..."
                />
              </label>

              <label className="aleka-field">
                <span>Dish Thumbnail Photo (optional, max 5 MB · transparent PNG/WebP or JPG)</span>
                <input
                  ref={newDishFileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                  onChange={(e) => setNewDishFile(e.target.files?.[0] ?? null)}
                />
              </label>

              {newDishPreview && (
                <div className="aleka-thumb-preview-row">
                  <img src={newDishPreview} alt="Dish thumbnail preview" />
                  <button
                    type="button"
                    className="aleka-btn"
                    onClick={() => {
                      setNewDishFile(null)
                      if (newDishFileInputRef.current) newDishFileInputRef.current.value = ''
                    }}
                  >
                    Clear Thumbnail
                  </button>
                </div>
              )}

              <button type="submit" className="aleka-btn is-primary" disabled={menuBusy}>
                {menuBusy ? 'Adding...' : 'Add Dish'}
              </button>
            </form>

            <div className="aleka-panel">
              <div className="aleka-section-head">
                <h2>Current Menu</h2>
                <div className="aleka-pill-group">
                  <button
                    type="button"
                    className={`aleka-pill${menuCategoryFilter === 'meat' ? ' is-active' : ''}`}
                    onClick={() => setMenuCategoryFilter('meat')}
                  >
                    የፍስክ ({menuItems.filter((i) => i.category === 'meat').length})
                  </button>
                  <button
                    type="button"
                    className={`aleka-pill${menuCategoryFilter === 'fasting' ? ' is-active' : ''}`}
                    onClick={() => setMenuCategoryFilter('fasting')}
                  >
                    የጾም ({menuItems.filter((i) => i.category === 'fasting').length})
                  </button>
                </div>
              </div>

              {menuLoading && menuItems.length === 0 ? (
                <p className="aleka-muted">Loading menu...</p>
              ) : filteredMenu.length === 0 ? (
                <p className="aleka-muted">No dishes in this category.</p>
              ) : (
                <div className="aleka-stack">
                  {filteredMenu.map((item) => {
                    const isEditing = editingDishId === item.id
                    return (
                      <div className="aleka-item-card" key={item.id}>
                        {isEditing ? (
                          <form
                            className="aleka-form"
                            onSubmit={(e) => handleSaveDishEdit(e, item.id)}
                          >
                            <div className="aleka-inline-grid">
                              <label className="aleka-field">
                                <span>Category</span>
                                <select
                                  value={editDishCategory}
                                  onChange={(e) =>
                                    setEditDishCategory(e.target.value as 'meat' | 'fasting')
                                  }
                                >
                                  <option value="meat">የፍስክ</option>
                                  <option value="fasting">የጾም</option>
                                </select>
                              </label>
                              <label className="aleka-field">
                                <span>Price</span>
                                <input
                                  type="text"
                                  value={editDishPrice}
                                  onChange={(e) => setEditDishPrice(e.target.value)}
                                  required
                                />
                              </label>
                            </div>

                            <label className="aleka-field">
                              <span>Dish Name</span>
                              <input
                                type="text"
                                value={editDishName}
                                onChange={(e) => setEditDishName(e.target.value)}
                                required
                              />
                            </label>

                            <label className="aleka-field">
                              <span>BEU Delivery Link</span>
                              <input
                                type="url"
                                value={editDishBeuUrl}
                                onChange={(e) => setEditDishBeuUrl(e.target.value)}
                                placeholder={DEFAULT_BEU_URL}
                              />
                            </label>

                            <label className="aleka-field">
                              <span>Upload / Replace Dish Thumbnail (optional)</span>
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                                onChange={(e) => {
                                  const f = e.target.files?.[0] ?? null
                                  setEditDishFile(f)
                                  if (f) setEditRemoveThumbnail(false)
                                }}
                              />
                            </label>

                            {editDishPreview ? (
                              <div className="aleka-thumb-preview-row">
                                <img src={editDishPreview} alt="New thumbnail preview" />
                                <button
                                  type="button"
                                  className="aleka-btn"
                                  onClick={() => setEditDishFile(null)}
                                >
                                  Clear Selection
                                </button>
                              </div>
                            ) : (
                              item.thumbnail_url &&
                              !editRemoveThumbnail && (
                                <div className="aleka-thumb-preview-row">
                                  <img src={item.thumbnail_url} alt={item.name} />
                                  <button
                                    type="button"
                                    className="aleka-btn is-danger"
                                    onClick={() => setEditRemoveThumbnail(true)}
                                  >
                                    Remove Thumbnail
                                  </button>
                                </div>
                              )
                            )}

                            <div className="aleka-row-actions">
                              <button
                                type="submit"
                                className="aleka-btn is-primary"
                                disabled={menuBusy}
                              >
                                {menuBusy ? 'Saving...' : 'Save'}
                              </button>
                              <button
                                type="button"
                                className="aleka-btn"
                                onClick={cancelEditDish}
                                disabled={menuBusy}
                              >
                                Cancel
                              </button>
                            </div>
                          </form>
                        ) : (
                          <>
                            <div className="aleka-dish-head">
                              <div className="aleka-dish-title-wrap">
                                {item.thumbnail_url ? (
                                  <img
                                    className="aleka-dish-thumb"
                                    src={item.thumbnail_url}
                                    alt={item.name}
                                  />
                                ) : (
                                  <span className="aleka-dish-thumb-empty" title="Using default fork & plate icon">
                                    No Photo
                                  </span>
                                )}
                                <strong>{item.name}</strong>
                              </div>
                              <span className="aleka-price-pill">{item.price}</span>
                            </div>
                            <a
                              className="aleka-link-preview"
                              href={item.beu_url}
                              target="_blank"
                              rel="noreferrer"
                            >
                              {item.beu_url} ↗
                            </a>
                            <div className="aleka-row-actions">
                              <button
                                type="button"
                                className="aleka-btn"
                                onClick={() => startEditDish(item)}
                              >
                                Edit Dish / Photo
                              </button>
                              <button
                                type="button"
                                className="aleka-btn is-danger"
                                onClick={() => handleDeleteDish(item)}
                                disabled={menuBusy}
                              >
                                Remove
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* === REVIEWS MODERATION (TIER 1 & TIER 2) === */}
      {activeTab === 'reviews' && (
        <section className="aleka-section">
          <div className="aleka-panel">
            <div className="aleka-section-head">
              <div>
                <h2>Review Moderation</h2>
                <p className="aleka-muted">
                  Hidden reviews stay archived here and can be unhidden anytime.
                </p>
              </div>
              <div className="aleka-pill-group">
                {(['all', 'visible', 'hidden'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    className={`aleka-pill${reviewFilter === f ? ' is-active' : ''}`}
                    onClick={() => setReviewFilter(f)}
                  >
                    {f === 'all'
                      ? `All (${reviews.length})`
                      : f === 'visible'
                        ? `Visible (${reviews.filter((r) => !r.is_hidden).length})`
                        : `Hidden (${reviews.filter((r) => r.is_hidden).length})`}
                  </button>
                ))}
              </div>
            </div>

            {reviewsLoading && reviews.length === 0 ? (
              <p className="aleka-muted">Loading reviews...</p>
            ) : filteredReviews.length === 0 ? (
              <p className="aleka-muted">No reviews match this filter.</p>
            ) : (
              <div className="aleka-stack">
                {filteredReviews.map((item) => (
                  <article
                    className={`aleka-item-card${item.is_hidden ? ' is-muted' : ''}`}
                    key={item.id}
                  >
                    <div className="aleka-dish-head">
                      <div>
                        <strong>{item.name}</strong>{' '}
                        <small className="aleka-muted">
                          #{String(item.index).padStart(2, '0')} · {formatDateTime(item.created_at)}
                        </small>
                      </div>
                      <span
                        className={`aleka-status-badge ${item.is_hidden ? 'is-hidden' : 'is-visible'}`}
                      >
                        {item.is_hidden ? 'Hidden' : 'Visible'}
                      </span>
                    </div>
                    <p className="aleka-post-body">“{item.review}”</p>
                    <div className="aleka-row-actions">
                      <button
                        type="button"
                        className={`aleka-btn ${item.is_hidden ? 'is-primary' : 'is-danger'}`}
                        onClick={() => handleToggleReviewVisibility(item)}
                        disabled={reviewBusyId === item.id}
                      >
                        {reviewBusyId === item.id
                          ? 'Updating...'
                          : item.is_hidden
                            ? 'Unhide Review'
                            : 'Hide Review'}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* === TIER 2 ADMINS (TIER 1 ONLY) === */}
      {isTier1 && activeTab === 'admins' && (
        <section className="aleka-section">
          <div className="aleka-split-grid">
            <form className="aleka-panel aleka-form" onSubmit={handleCreateTier2Admin}>
              <h2>Appoint Tier 2 Admin</h2>
              <p className="aleka-muted">
                Tier 2 admins can manage the Newsfeed, Menu/Prices/Thumbnails/BEU links, and
                Hide/Unhide reviews. They cannot view analytics or manage other admins.
              </p>

              <label className="aleka-field">
                <span>Username (3–32 chars, letters/numbers/._-)</span>
                <input
                  type="text"
                  value={newAdminUsername}
                  onChange={(e) => setNewAdminUsername(e.target.value)}
                  placeholder="e.g., manager1"
                  required
                  minLength={3}
                  maxLength={32}
                />
              </label>

              <label className="aleka-field">
                <span>Password (min 6 characters)</span>
                <input
                  type="password"
                  value={newAdminPassword}
                  onChange={(e) => setNewAdminPassword(e.target.value)}
                  placeholder="Enter initial password"
                  required
                  minLength={6}
                />
              </label>

              <button type="submit" className="aleka-btn is-primary" disabled={adminBusy}>
                {adminBusy ? 'Appointing...' : 'Appoint Tier 2 Admin'}
              </button>
            </form>

            <div className="aleka-panel">
              <h2>Appointed Tier 2 Admins ({admins.length})</h2>
              {adminsLoading && admins.length === 0 ? (
                <p className="aleka-muted">Loading admins...</p>
              ) : admins.length === 0 ? (
                <p className="aleka-muted">No Tier 2 admins appointed yet.</p>
              ) : (
                <div className="aleka-stack">
                  {admins.map((admin) => (
                    <div className="aleka-item-card" key={admin.id}>
                      <div className="aleka-dish-head">
                        <div>
                          <strong>{admin.username}</strong>
                          <div>
                            <small className="aleka-muted">
                              Appointed by {admin.created_by} · {formatDateTime(admin.created_at)}
                            </small>
                          </div>
                        </div>
                        <button
                          type="button"
                          className="aleka-btn is-danger"
                          onClick={() => handleRemoveTier2Admin(admin)}
                          disabled={adminBusy}
                        >
                          Revoke
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  )
}