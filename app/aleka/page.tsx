'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import PwaInstallButton from '@/components/PwaInstallButton'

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

type Tier2ActivityLog = {
  id: string
  admin_username: string
  section: 'menu' | 'newsfeed' | 'reviews'
  action: string
  target_label: string | null
  details: string | null
  created_at: string
}

type MenuItem = {
  id: string
  category: 'meat' | 'fasting'
  name: string
  price: string
  beu_url: string
  beu_available: boolean
  is_available: boolean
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

type SiteSettings = {
  show_public_download: boolean
  show_admin_download: boolean
  updated_at: string | null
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

type DashboardTab = 'analytics' | 'newsfeed' | 'menu' | 'reviews' | 'admins' | 'activity'

const DEFAULT_BEU_URL = 'https://share.beudelivery.com/Dlej9703oHKmM0NrKR6J'
const LIVE_SYNC_INTERVAL_MS = 6000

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

function formatOrderLabel(type: 'visit' | 'dish_click' | 'order_beu' | 'order_call'): string {
  switch (type) {
    case 'order_beu':
      return 'BEU Order'
    case 'order_call':
      return 'Free Delivery (Call)'
    case 'dish_click':
      return 'Dish Click'
    case 'visit':
      return 'Site Visit'
  }
}

function formatSectionLabel(section: 'menu' | 'newsfeed' | 'reviews'): string {
  switch (section) {
    case 'menu':
      return 'Menu'
    case 'newsfeed':
      return 'Newsfeed'
    case 'reviews':
      return 'Reviews'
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

  // Site settings (Download button visibility toggles — default false to prevent flash)
  const [siteSettings, setSiteSettings] = useState<SiteSettings>({
    show_public_download: false,
    show_admin_download: false,
    updated_at: null,
  })
  const [settingsBusy, setSettingsBusy] = useState(false)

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

  // Menu state (with per-dish thumbnail upload, Availability & BEU toggles)
  const [menuItems, setMenuItems] = useState<MenuItem[]>([])
  const [menuLoading, setMenuLoading] = useState(false)
  const [menuCategoryFilter, setMenuCategoryFilter] = useState<'meat' | 'fasting'>('meat')
  const [newDishCategory, setNewDishCategory] = useState<'meat' | 'fasting'>('meat')
  const [newDishName, setNewDishName] = useState('')
  const [newDishPrice, setNewDishPrice] = useState('')
  const [newDishAvailable, setNewDishAvailable] = useState(true)
  const [newDishBeuAvailable, setNewDishBeuAvailable] = useState(true)
  const [newDishBeuUrl, setNewDishBeuUrl] = useState('')
  const [newDishFile, setNewDishFile] = useState<File | null>(null)
  const [newDishPreview, setNewDishPreview] = useState<string | null>(null)
  const newDishFileInputRef = useRef<HTMLInputElement | null>(null)
  const [menuBusy, setMenuBusy] = useState(false)
  const [availabilityBusyId, setAvailabilityBusyId] = useState<string | null>(null)

  const [editingDishId, setEditingDishId] = useState<string | null>(null)
  const [editDishCategory, setEditDishCategory] = useState<'meat' | 'fasting'>('meat')
  const [editDishName, setEditDishName] = useState('')
  const [editDishPrice, setEditDishPrice] = useState('')
  const [editDishAvailable, setEditDishAvailable] = useState(true)
  const [editDishBeuAvailable, setEditDishBeuAvailable] = useState(true)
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

  // Tier 2 Activity Logs state (Tier 1)
  const [activityLogs, setActivityLogs] = useState<Tier2ActivityLog[]>([])
  const [activityAdmins, setActivityAdmins] = useState<string[]>([])
  const [activityLoading, setActivityLoading] = useState(false)
  const [activitySection, setActivitySection] = useState<'all' | 'menu' | 'newsfeed' | 'reviews'>('all')
  const [activityAdminFilter, setActivityAdminFilter] = useState<string>('all')

  const syncInFlightRef = useRef(false)

  const notify = useCallback((type: 'ok' | 'err', text: string) => {
    setBanner({ type, text })
  }, [])

  const loadSettings = useCallback(async () => {
    try {
      const res = await fetch('/api/settings', { cache: 'no-store' })
      const data = await res.json().catch(() => null)
      if (res.ok && data?.settings) {
        setSiteSettings({
          show_public_download: data.settings.show_public_download !== false,
          show_admin_download: data.settings.show_admin_download !== false,
          updated_at: data.settings.updated_at ?? null,
        })
      }
    } catch {
      // Ignore transient network errors
    }
  }, [])

  const loadPosts = useCallback(async (silent = false) => {
    if (!silent) setPostsLoading(true)
    try {
      const res = await fetch('/api/newsfeed', { cache: 'no-store' })
      const data = await res.json().catch(() => null)
      if (res.ok && Array.isArray(data?.posts)) {
        setPosts(data.posts)
      }
    } finally {
      if (!silent) setPostsLoading(false)
    }
  }, [])

  const loadMenu = useCallback(async (silent = false) => {
    if (!silent) setMenuLoading(true)
    try {
      const res = await fetch('/api/menu?includeUnavailable=1', { cache: 'no-store' })
      const data = await res.json().catch(() => null)
      if (res.ok && Array.isArray(data?.items)) {
        setMenuItems(data.items)
      }
    } finally {
      if (!silent) setMenuLoading(false)
    }
  }, [])

  const loadReviews = useCallback(async (silent = false) => {
    if (!silent) setReviewsLoading(true)
    try {
      const res = await fetch('/api/reviews?includeHidden=1', { cache: 'no-store' })
      const data = await res.json().catch(() => null)
      if (res.ok && Array.isArray(data?.reviews)) {
        setReviews(data.reviews)
      }
    } finally {
      if (!silent) setReviewsLoading(false)
    }
  }, [])

  const loadAnalytics = useCallback(
    async (range: '24h' | '7d' | '30d' | 'all', silent = false) => {
      if (!silent) setAnalyticsLoading(true)
      try {
        const res = await fetch(`/api/analytics?range=${range}`, { cache: 'no-store' })
        const data = await res.json().catch(() => null)
        if (res.ok && data?.totals) {
          setAnalytics(data as AnalyticsResponse)
        }
      } finally {
        if (!silent) setAnalyticsLoading(false)
      }
    },
    []
  )

  const loadAdmins = useCallback(async (silent = false) => {
    if (!silent) setAdminsLoading(true)
    try {
      const res = await fetch('/api/aleka/admins', { cache: 'no-store' })
      const data = await res.json().catch(() => null)
      if (res.ok && Array.isArray(data?.admins)) {
        setAdmins(data.admins)
      }
    } finally {
      if (!silent) setAdminsLoading(false)
    }
  }, [])

  const loadActivity = useCallback(
    async (
      section: 'all' | 'menu' | 'newsfeed' | 'reviews',
      adminUsername: string,
      silent = false
    ) => {
      if (!silent) setActivityLoading(true)
      try {
        const params = new URLSearchParams()
        if (section !== 'all') params.set('section', section)
        if (adminUsername && adminUsername !== 'all') params.set('admin', adminUsername)
        const qs = params.toString()
        const res = await fetch(`/api/aleka/activity${qs ? `?${qs}` : ''}`, {
          cache: 'no-store',
        })
        const data = await res.json().catch(() => null)
        if (res.ok && Array.isArray(data?.logs)) {
          setActivityLogs(data.logs)
          if (Array.isArray(data?.admins)) {
            setActivityAdmins(data.admins)
          }
        }
      } finally {
        if (!silent) setActivityLoading(false)
      }
    },
    []
  )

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
    loadSettings()
    if (user.role === 'tier1') {
      loadAdmins()
    }
  }, [user, loadPosts, loadMenu, loadReviews, loadSettings, loadAdmins])

  useEffect(() => {
    if (!user || user.role !== 'tier1') return
    loadAnalytics(analyticsRange)
  }, [user, analyticsRange, loadAnalytics])

  useEffect(() => {
    if (!user || user.role !== 'tier1') return
    loadActivity(activitySection, activityAdminFilter)
  }, [user, activitySection, activityAdminFilter, loadActivity])

  // Silent background auto-sync so changes, reviews, orders & logs appear automatically
  useEffect(() => {
    if (!user) return

    const syncAllSilently = async () => {
      if (document.hidden || syncInFlightRef.current) return
      syncInFlightRef.current = true
      try {
        const tasks: Promise<void>[] = [
          loadPosts(true),
          loadMenu(true),
          loadReviews(true),
          loadSettings(),
        ]
        if (user.role === 'tier1') {
          tasks.push(
            loadAnalytics(analyticsRange, true),
            loadAdmins(true),
            loadActivity(activitySection, activityAdminFilter, true)
          )
        }
        await Promise.allSettled(tasks)
      } finally {
        syncInFlightRef.current = false
      }
    }

    const intervalId = window.setInterval(syncAllSilently, LIVE_SYNC_INTERVAL_MS)
    const onVisibility = () => {
      if (!document.hidden) syncAllSilently()
    }
    const onFocus = () => {
      syncAllSilently()
    }

    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('focus', onFocus)

    return () => {
      window.clearInterval(intervalId)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('focus', onFocus)
    }
  }, [
    user,
    analyticsRange,
    activitySection,
    activityAdminFilter,
    loadPosts,
    loadMenu,
    loadReviews,
    loadSettings,
    loadAnalytics,
    loadAdmins,
    loadActivity,
  ])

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
    setActivityLogs([])
    setActivityAdmins([])
    setBanner(null)
  }

  // --- Tier 1 Download Button Visibility Handler ---
  const handleToggleDownloadSetting = async (
    key: 'show_public_download' | 'show_admin_download',
    nextValue: boolean
  ) => {
    if (settingsBusy) return
    const previous = siteSettings
    setSettingsBusy(true)
    setSiteSettings((prev) => ({ ...prev, [key]: nextValue }))
    setBanner(null)

    try {
      const res = await fetch('/api/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [key]: nextValue }),
      })
      const data = await res.json().catch(() => null)
      if (res.ok && data?.settings) {
        setSiteSettings({
          show_public_download: data.settings.show_public_download !== false,
          show_admin_download: data.settings.show_admin_download !== false,
          updated_at: data.settings.updated_at ?? null,
        })
        notify(
          'ok',
          key === 'show_public_download'
            ? `Public page Download button is now ${nextValue ? 'visible' : 'hidden'}.`
            : `Admin page Download button is now ${nextValue ? 'visible' : 'hidden'}.`
        )
      } else {
        setSiteSettings(previous)
        notify('err', data?.error || 'Could not save download button visibility.')
      }
    } catch {
      setSiteSettings(previous)
      notify('err', 'Network error while updating visibility.')
    } finally {
      setSettingsBusy(false)
    }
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

  // --- Menu Handlers (with Thumbnail Upload + Availability + BEU Checkboxes) ---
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
      formData.append('is_available', String(newDishAvailable))
      formData.append('beu_available', String(newDishBeuAvailable))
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
        setNewDishAvailable(true)
        setNewDishBeuAvailable(true)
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

  const handleToggleDishAvailability = async (item: MenuItem, nextAvailable: boolean) => {
    if (availabilityBusyId) return
    const previous = menuItems
    setAvailabilityBusyId(item.id)
    setMenuItems((prev) =>
      prev.map((d) => (d.id === item.id ? { ...d, is_available: nextAvailable } : d))
    )
    setBanner(null)

    try {
      const res = await fetch('/api/menu', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: item.id, is_available: nextAvailable }),
      })
      const data = await res.json().catch(() => null)
      if (res.ok && Array.isArray(data?.items)) {
        setMenuItems(data.items)
        notify(
          'ok',
          nextAvailable
            ? `"${item.name}" is now available on the public menu.`
            : `"${item.name}" is now hidden from the public menu.`
        )
      } else {
        setMenuItems(previous)
        notify('err', data?.error || 'Could not update dish availability.')
      }
    } catch {
      setMenuItems(previous)
      notify('err', 'Network error while updating dish availability.')
    } finally {
      setAvailabilityBusyId(null)
    }
  }

  const startEditDish = (item: MenuItem) => {
    setEditingDishId(item.id)
    setEditDishCategory(item.category)
    setEditDishName(item.name)
    setEditDishPrice(item.price)
    setEditDishAvailable(item.is_available !== false)
    setEditDishBeuAvailable(item.beu_available !== false)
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
      formData.append('is_available', String(editDishAvailable))
      formData.append('beu_available', String(editDishBeuAvailable))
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
      <div className="aleka-shell">
        <div className="ambient-backdrop" aria-hidden="true" />
        <div className="site-vignette" aria-hidden="true" />
        <div className="aleka-login-wrap">
          <div className="aleka-login-card">
            <p className="aleka-muted">Checking session...</p>
          </div>
        </div>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="aleka-shell">
        <div className="ambient-backdrop" aria-hidden="true" />
        <div className="site-vignette" aria-hidden="true" />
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

            <div className="aleka-login-footer">
              <a className="aleka-back-link" href="/">
                ← Back to Public Site
              </a>
            </div>
          </form>
        </div>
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
    <div className="aleka-shell">
      <div className="ambient-backdrop" aria-hidden="true" />
      <div className="site-vignette" aria-hidden="true" />
      <div className="aleka-container">
        <header className="aleka-topbar">
          <div className="aleka-topbar-left">
            <span className="aleka-eyebrow">GUCHEL MA&apos;ED · CONTROL ROOM</span>
            <h1>Aleka Dashboard</h1>
          </div>

          <div className="aleka-topbar-right">
            <PwaInstallButton
              variant="admin"
              visible={siteSettings.show_admin_download}
            />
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
          {isTier1 && (
            <button
              type="button"
              className={`aleka-tab${activeTab === 'activity' ? ' is-active' : ''}`}
              onClick={() => {
                setActiveTab('activity')
                loadActivity(activitySection, activityAdminFilter)
              }}
            >
              Tier 2 Activity ({activityLogs.length})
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

        {/* === CROWD ANALYTICS & DOWNLOAD VISIBILITY (TIER 1 ONLY) === */}
        {isTier1 && activeTab === 'analytics' && (
          <section className="aleka-section">
            <div className="aleka-panel aleka-settings-panel">
              <div className="aleka-section-head">
                <div>
                  <h3>App Download Button Visibility</h3>
                  <p className="aleka-muted">
                    Show or hide the animated Download button independently on the Public site and
                    Admin dashboard.
                  </p>
                </div>
              </div>

              <div className="aleka-settings-grid">
                <label className="aleka-checkbox-row aleka-setting-toggle">
                  <span className="aleka-checkbox-label">
                    <input
                      type="checkbox"
                      checked={siteSettings.show_public_download}
                      disabled={settingsBusy}
                      onChange={(e) =>
                        handleToggleDownloadSetting('show_public_download', e.target.checked)
                      }
                    />
                    <span>Show Public Download Button (ጉቸል ማዕድ)</span>
                  </span>
                  <small className="aleka-checkbox-hint">
                    {siteSettings.show_public_download
                      ? 'Visible to visitors on the public site'
                      : 'Hidden from the public site'}
                  </small>
                </label>

                <label className="aleka-checkbox-row aleka-setting-toggle">
                  <span className="aleka-checkbox-label">
                    <input
                      type="checkbox"
                      checked={siteSettings.show_admin_download}
                      disabled={settingsBusy}
                      onChange={(e) =>
                        handleToggleDownloadSetting('show_admin_download', e.target.checked)
                      }
                    />
                    <span>Show Admin Download Button (ጉቸል ADMIN)</span>
                  </span>
                  <small className="aleka-checkbox-hint">
                    {siteSettings.show_admin_download
                      ? 'Visible on /aleka dashboard after sign-in'
                      : 'Hidden from /aleka'}
                  </small>
                </label>
              </div>
            </div>

            <div className="aleka-section-head">
              <div>
                <h2>Crowd Data &amp; Orders</h2>
                <p className="aleka-muted">
                  Orders count every click on BEU Delivery or Free Delivery (Call) buttons.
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
                      BEU: {analytics.totals.beuOrders} · Free Delivery: {analytics.totals.callOrders}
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
                    <strong>{analytics.totals.generalBeuOrders}</strong> · Free Delivery (Call){' '}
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
                              style={{
                                width: `${day.orders > 0 ? Math.max(2, (day.orders / maxDailyValue) * 100) : 0}%`,
                              }}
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
                            <th>Free Delivery</th>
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
                  <h3>Recent Orders (Latest 25)</h3>
                  {analytics.recentEvents.length === 0 ? (
                    <p className="aleka-muted">No orders recorded yet.</p>
                  ) : (
                    <ul className="aleka-event-list">
                      {analytics.recentEvents.map((ev) => (
                        <li key={ev.id}>
                          <span className={`aleka-event-tag is-${ev.event_type}`}>
                            {formatOrderLabel(ev.event_type)}
                          </span>
                          <span className="aleka-event-dish">
                            {ev.dish_name || 'General order button'}
                          </span>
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
                  Appears in the ምን አዲስ? glass panel on the homepage automatically.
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
                  Toggle Availability or BEU per dish and upload a thumbnail for hover, mobile rows,
                  and the order popup.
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

                <div className="aleka-checkbox-row">
                  <label className="aleka-checkbox-label">
                    <input
                      type="checkbox"
                      checked={newDishAvailable}
                      onChange={(e) => setNewDishAvailable(e.target.checked)}
                    />
                    <span>Available</span>
                  </label>
                  <small className="aleka-checkbox-hint">
                    {newDishAvailable
                      ? 'Visible on the public menu.'
                      : 'Hidden from the public menu until re-checked.'}
                  </small>
                </div>

                <div className="aleka-checkbox-row">
                  <label className="aleka-checkbox-label">
                    <input
                      type="checkbox"
                      checked={newDishBeuAvailable}
                      onChange={(e) => setNewDishBeuAvailable(e.target.checked)}
                    />
                    <span>BEU</span>
                  </label>
                  <small className="aleka-checkbox-hint">
                    {newDishBeuAvailable
                      ? 'BEU Delivery button will appear for this dish.'
                      : 'Only the Free Delivery button will appear for this dish.'}
                  </small>
                </div>

                {newDishBeuAvailable && (
                  <label className="aleka-field">
                    <span>BEU Delivery Link (optional — defaults to main store)</span>
                    <input
                      type="url"
                      value={newDishBeuUrl}
                      onChange={(e) => setNewDishBeuUrl(e.target.value)}
                      placeholder="https://share.beudelivery.com/..."
                    />
                  </label>
                )}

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
                      const beuOn = item.beu_available !== false
                      const isAvailable = item.is_available !== false
                      return (
                        <div
                          className={`aleka-item-card${!isAvailable ? ' is-muted' : ''}`}
                          key={item.id}
                        >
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

                              <div className="aleka-checkbox-row">
                                <label className="aleka-checkbox-label">
                                  <input
                                    type="checkbox"
                                    checked={editDishAvailable}
                                    onChange={(e) => setEditDishAvailable(e.target.checked)}
                                  />
                                  <span>Available</span>
                                </label>
                                <small className="aleka-checkbox-hint">
                                  {editDishAvailable
                                    ? 'Visible on the public menu'
                                    : 'Hidden from public menu (restores in original spot)'}
                                </small>
                              </div>

                              <div className="aleka-checkbox-row">
                                <label className="aleka-checkbox-label">
                                  <input
                                    type="checkbox"
                                    checked={editDishBeuAvailable}
                                    onChange={(e) => setEditDishBeuAvailable(e.target.checked)}
                                  />
                                  <span>BEU</span>
                                </label>
                                <small className="aleka-checkbox-hint">
                                  {editDishBeuAvailable
                                    ? 'Available on BEU Delivery'
                                    : 'Free Delivery only (BEU hidden)'}
                                </small>
                              </div>

                              {editDishBeuAvailable && (
                                <label className="aleka-field">
                                  <span>BEU Delivery Link</span>
                                  <input
                                    type="url"
                                    value={editDishBeuUrl}
                                    onChange={(e) => setEditDishBeuUrl(e.target.value)}
                                    placeholder={DEFAULT_BEU_URL}
                                  />
                                </label>
                              )}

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
                                    <span
                                      className="aleka-dish-thumb-empty"
                                      title="Using default fork & plate icon"
                                    >
                                      No Photo
                                    </span>
                                  )}
                                  <strong>{item.name}</strong>
                                </div>
                                <div className="aleka-dish-badges">
                                  <span
                                    className={`aleka-beu-badge ${beuOn ? 'is-on' : 'is-off'}`}
                                  >
                                    {beuOn ? 'BEU: ON' : 'BEU: OFF'}
                                  </span>
                                  <span className="aleka-price-pill">{item.price}</span>
                                </div>
                              </div>
                              {beuOn ? (
                                <a
                                  className="aleka-link-preview"
                                  href={item.beu_url}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  {item.beu_url} ↗
                                </a>
                              ) : (
                                <p className="aleka-muted">Free Delivery only (BEU button hidden)</p>
                              )}
                              <div className="aleka-row-actions">
                                <label className="aleka-checkbox-label">
                                  <input
                                    type="checkbox"
                                    checked={isAvailable}
                                    disabled={availabilityBusyId === item.id}
                                    onChange={(e) =>
                                      handleToggleDishAvailability(item, e.target.checked)
                                    }
                                  />
                                  <span>{isAvailable ? 'Available' : 'Unavailable (Hidden)'}</span>
                                </label>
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
                  Tier 2 admins can manage the Newsfeed, Menu/Prices/Thumbnails/Availability/BEU
                  toggles, and Hide/Unhide reviews. All of their actions are logged in the Tier 2
                  Activity tab.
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

        {/* === TIER 2 ACTIVITY LOG (TIER 1 ONLY) === */}
        {isTier1 && activeTab === 'activity' && (
          <section className="aleka-section">
            <div className="aleka-panel">
              <div className="aleka-section-head">
                <div>
                  <h2>Tier 2 Admin Activity Log</h2>
                  <p className="aleka-muted">
                    Every Menu, Newsfeed, and Review change made by a Tier 2 editor with exact
                    Addis Ababa timestamps.
                  </p>
                </div>
                <div className="aleka-activity-controls">
                  <div className="aleka-pill-group">
                    {(['all', 'menu', 'newsfeed', 'reviews'] as const).map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        className={`aleka-pill${activitySection === sec ? ' is-active' : ''}`}
                        onClick={() => setActivitySection(sec)}
                      >
                        {sec === 'all' ? 'All' : formatSectionLabel(sec)}
                      </button>
                    ))}
                  </div>

                  {activityAdmins.length > 0 && (
                    <select
                      className="aleka-activity-select"
                      aria-label="Filter by Tier 2 admin"
                      value={activityAdminFilter}
                      onChange={(e) => setActivityAdminFilter(e.target.value)}
                    >
                      <option value="all">All Tier 2 Admins</option>
                      {activityAdmins.map((username) => (
                        <option key={username} value={username}>
                          {username}
                        </option>
                      ))}
                    </select>
                  )}

                  <button
                    type="button"
                    className="aleka-pill"
                    onClick={() => loadActivity(activitySection, activityAdminFilter)}
                    disabled={activityLoading}
                  >
                    {activityLoading ? '...' : 'Refresh'}
                  </button>
                </div>
              </div>

              {activityLoading && activityLogs.length === 0 ? (
                <p className="aleka-muted">Loading Tier 2 activity logs...</p>
              ) : activityLogs.length === 0 ? (
                <p className="aleka-muted">
                  No Tier 2 admin actions recorded for this filter yet.
                </p>
              ) : (
                <div className="aleka-activity-list">
                  {activityLogs.map((log) => (
                    <article className="aleka-activity-card" key={log.id}>
                      <div className="aleka-activity-head">
                        <div className="aleka-activity-left">
                          <span className="aleka-activity-admin">{log.admin_username}</span>
                          <span className={`aleka-activity-section is-${log.section}`}>
                            {formatSectionLabel(log.section)}
                          </span>
                          <strong className="aleka-activity-action">{log.action}</strong>
                        </div>
                        <time className="aleka-activity-time" dateTime={log.created_at}>
                          {formatDateTime(log.created_at)}
                        </time>
                      </div>
                      {log.target_label && (
                        <div className="aleka-activity-target">{log.target_label}</div>
                      )}
                      {log.details && <p className="aleka-activity-details">{log.details}</p>}
                    </article>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}