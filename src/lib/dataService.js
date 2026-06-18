import { isDemoMode, supabase } from './supabaseClient'

const DEMO_STORE_KEY = 'shroomies-demo-store'
const CURRENT_USER_KEY = 'shroomies-current-user-id'

const demoUsers = [
  {
    id: 'demo-client-mickey',
    email: 'mickey@bots.local',
    displayName: 'Mickey@Bots',
    password: '1234',
    role: 'client',
  },
  {
    id: 'demo-owner-shroomes',
    email: 'shroomes@gaborone.local',
    displayName: 'Shroomes@Gaborone',
    password: '1234',
    role: 'owner',
  },
]

export { isDemoMode }

export function roleHome(role) {
  if (role === 'owner') return '/owner'
  if (role === 'client') return '/card'
  return '/login'
}

function nowIso() {
  return new Date().toISOString()
}

function randomId(prefix) {
  const bytes = new Uint8Array(8)
  crypto.getRandomValues(bytes)
  const suffix = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return `${prefix}-${suffix}`
}

function randomToken() {
  const bytes = new Uint8Array(24)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

function randomVoucherCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = new Uint8Array(6)
  crypto.getRandomValues(bytes)
  return `SHROOM-${Array.from(bytes, (byte) => chars[byte % chars.length]).join('')}`
}

function sameDay(a, b) {
  return new Date(a).toDateString() === new Date(b).toDateString()
}

function baseDemoStore() {
  const client = demoUsers.find((user) => user.role === 'client')
  const owner = demoUsers.find((user) => user.role === 'owner')
  const clientRecord = {
    id: 'demo-client-record-mickey',
    profile_id: client.id,
    name: client.displayName,
    phone: '',
    email: client.email,
    active: true,
    created_by: owner.id,
    created_at: nowIso(),
  }

  return {
    users: demoUsers,
    clients: [clientRecord],
    loyaltyCards: [
      {
        id: 'demo-card-mickey-active',
        client_id: clientRecord.id,
        status: 'active',
        started_at: nowIso(),
        completed_at: null,
      },
    ],
    visitTokens: [],
    stamps: [],
    vouchers: [],
  }
}

function ensureDemoStore() {
  const existing = localStorage.getItem(DEMO_STORE_KEY)
  if (existing) return JSON.parse(existing)

  const seededStore = baseDemoStore()
  localStorage.setItem(DEMO_STORE_KEY, JSON.stringify(seededStore))
  return seededStore
}

function saveDemoStore(store) {
  localStorage.setItem(DEMO_STORE_KEY, JSON.stringify(store))
}

function withoutPassword(user) {
  if (!user) return null
  const safeUser = { ...user }
  delete safeUser.password
  return {
    ...safeUser,
    full_name: user.displayName,
  }
}

async function supabaseProfile() {
  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession()

  if (sessionError || !session?.user) {
    return { session: null, profile: null, error: sessionError }
  }

  const { data: profile, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', session.user.id)
    .single()

  return { session, profile, error }
}

export async function login(email, password) {
  if (isDemoMode) {
    const store = ensureDemoStore()
    const normalizedEmail = email.trim().toLowerCase()
    const demoEmailAliases = {
      'shroomies@gaborone.local': 'shroomes@gaborone.local',
    }
    const loginEmail = demoEmailAliases[normalizedEmail] || normalizedEmail
    const user = store.users.find(
      (candidate) =>
        candidate.email.toLowerCase() === loginEmail && candidate.password === password,
    )

    if (!user) throw new Error('Invalid demo email or password.')

    localStorage.setItem(CURRENT_USER_KEY, user.id)
    return withoutPassword(user)
  }

  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error

  const { profile, error: profileError } = await supabaseProfile()
  if (profileError || !profile) {
    throw new Error('Logged in, but no profile role was found. Ask the owner to check your profile.')
  }

  return profile
}

export async function logout() {
  if (isDemoMode) {
    localStorage.removeItem(CURRENT_USER_KEY)
    return
  }

  await supabase.auth.signOut()
}

export async function getCurrentUser() {
  if (isDemoMode) {
    const store = ensureDemoStore()
    const currentUserId = localStorage.getItem(CURRENT_USER_KEY)
    return withoutPassword(store.users.find((user) => user.id === currentUserId))
  }

  const { session } = await supabaseProfile()
  return session?.user || null
}

export async function getProfile() {
  if (isDemoMode) return getCurrentUser()

  const { profile, error } = await supabaseProfile()
  if (error) return null
  return profile
}

export async function createClient({ fullName, phone, email, password }) {
  if (isDemoMode) {
    const store = ensureDemoStore()
    const existing = store.users.find((user) => user.email.toLowerCase() === email.trim().toLowerCase())
    if (existing) throw new Error('A demo user with that email already exists.')

    const currentUser = await getCurrentUser()
    const user = {
      id: randomId('demo-user'),
      email: email.trim(),
      displayName: fullName,
      password,
      role: 'client',
    }
    const client = {
      id: randomId('demo-client'),
      profile_id: user.id,
      name: fullName,
      phone,
      email: email.trim(),
      active: true,
      created_by: currentUser?.id || null,
      created_at: nowIso(),
    }
    const card = {
      id: randomId('demo-card'),
      client_id: client.id,
      status: 'active',
      started_at: nowIso(),
      completed_at: null,
    }

    store.users.push(user)
    store.clients.push(client)
    store.loyaltyCards.push(card)
    saveDemoStore(store)
    return client
  }

  const { data, error } = await supabase.functions.invoke('create-client-user', {
    body: {
      full_name: fullName,
      phone,
      email,
      password,
    },
  })

  if (error) {
    let backendMessage
    try {
      const body = await error.context?.json()
      backendMessage = body?.error || ''
    } catch {
      backendMessage = undefined
    }

    const notDeployed =
      error.message?.toLowerCase().includes('not found') ||
      error.message?.toLowerCase().includes('failed to send') ||
      error.message?.toLowerCase().includes('function not found')
    throw new Error(
      notDeployed
        ? 'Client creation backend is not deployed yet.'
        : backendMessage || error.message,
    )
  }

  if (data?.error) throw new Error(data.error)
  if (!data?.client) throw new Error('Client creation backend did not return a client record.')
  return data.client
}

export async function getClients(searchTerm = '') {
  if (isDemoMode) {
    const store = ensureDemoStore()
    const normalized = searchTerm.trim().toLowerCase()

    return store.clients
      .filter((client) =>
        normalized
          ? [client.name, client.phone, client.email].some((value) =>
              value?.toLowerCase().includes(normalized),
            )
          : true,
      )
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
  }

  let query = supabase
    .from('clients')
    .select('id, name, phone, email, active, created_at')
    .order('created_at', { ascending: false })

  if (searchTerm.trim()) {
    const term = searchTerm.trim()
    query = query.or(`name.ilike.%${term}%,phone.ilike.%${term}%,email.ilike.%${term}%`)
  }

  const { data, error } = await query
  if (error) throw error
  return data || []
}

export async function searchClients(term) {
  return getClients(term)
}

export async function createVisitToken() {
  const profile = await getProfile()
  if (!profile) throw new Error('You must be logged in to issue a visit QR.')

  const tokenCode = randomToken()
  const expiresAt = new Date(Date.now() + 2 * 60 * 1000).toISOString()

  if (isDemoMode) {
    const store = ensureDemoStore()
    const token = {
      id: randomId('demo-token'),
      token_code: tokenCode,
      issued_by: profile.id,
      expires_at: expiresAt,
      used_at: null,
      used_by_client_id: null,
      created_at: nowIso(),
    }

    store.visitTokens.push(token)
    saveDemoStore(store)
    return { tokenCode, expiresAt }
  }

  const { data, error } = await supabase
    .from('visit_tokens')
    .insert({
      token_code: tokenCode,
      issued_by: profile.id,
      expires_at: expiresAt,
      used_at: null,
      used_by_client_id: null,
    })
    .select()
    .single()

  if (error) throw error
  return { tokenCode: data.token_code, expiresAt: data.expires_at }
}

export async function claimVisitToken(tokenCode) {
  const profile = await getProfile()
  if (!profile) throw new Error('You must be logged in to claim a visit.')
  if (profile.role !== 'client') throw new Error('Only client accounts can claim visit stickers.')

  if (isDemoMode) {
    const store = ensureDemoStore()
    const token = store.visitTokens.find((candidate) => candidate.token_code === tokenCode)
    if (!token) throw new Error('That visit QR was not found.')
    if (token.used_at) throw new Error('That visit QR has already been used.')
    if (new Date(token.expires_at).getTime() < Date.now()) {
      throw new Error('That visit QR has expired. Please ask for a fresh one.')
    }

    const client = store.clients.find((candidate) => candidate.profile_id === profile.id && candidate.active)
    if (!client) throw new Error('No active client record found.')

    const claimedToday = store.stamps.some(
      (stamp) => stamp.client_id === client.id && sameDay(stamp.created_at, nowIso()),
    )
    if (claimedToday) throw new Error('You already received a sticker today. See you next visit.')

    const activeCard = store.loyaltyCards.find(
      (card) => card.client_id === client.id && card.status === 'active',
    )
    if (!activeCard) throw new Error('No active loyalty card found.')

    const stampCount = store.stamps.filter((stamp) => stamp.card_id === activeCard.id).length
    if (stampCount >= 10) throw new Error('This loyalty card is already complete.')

    const nextStamp = stampCount + 1
    store.stamps.push({
      id: randomId('demo-stamp'),
      client_id: client.id,
      card_id: activeCard.id,
      token_id: token.id,
      stamp_number: nextStamp,
      created_at: nowIso(),
    })

    token.used_at = nowIso()
    token.used_by_client_id = client.id

    let issuedVoucherCode = null
    if (nextStamp === 10) {
      activeCard.status = 'completed'
      activeCard.completed_at = nowIso()
      issuedVoucherCode = randomVoucherCode()
      store.vouchers.push({
        id: randomId('demo-voucher'),
        client_id: client.id,
        card_id: activeCard.id,
        voucher_code: issuedVoucherCode,
        status: 'unused',
        issued_at: nowIso(),
        redeemed_at: null,
      })
    }

    saveDemoStore(store)
    return { success: true, message: 'Sticker claimed successfully.', stampCount: nextStamp, voucherCode: issuedVoucherCode }
  }

  const { data, error } = await supabase.rpc('claim_visit_token', {
    p_token_code: tokenCode,
  })

  if (error) throw error
  const result = Array.isArray(data) ? data[0] : data
  return {
    success: true,
    message: result?.message,
    stampCount: result?.stamp_count,
    voucherCode: result?.voucher_code,
  }
}

export async function getClientCard() {
  const profile = await getProfile()
  if (!profile) throw new Error('No current user found.')

  if (isDemoMode) {
    const store = ensureDemoStore()
    const client = store.clients.find((candidate) => candidate.profile_id === profile.id && candidate.active)
    if (!client) throw new Error('No client record found yet.')

    const activeCard = store.loyaltyCards.find(
      (card) => card.client_id === client.id && card.status === 'active',
    )
    const latestCard =
      activeCard ||
      store.loyaltyCards
        .filter((card) => card.client_id === client.id)
        .sort((a, b) => new Date(b.started_at).getTime() - new Date(a.started_at).getTime())[0]

    const stampCount = latestCard
      ? store.stamps.filter((stamp) => stamp.card_id === latestCard.id).length
      : 0

    return { client, card: latestCard, stampCount }
  }

  const { data: client, error: clientError } = await supabase
    .from('clients')
    .select('id')
    .eq('profile_id', profile.id)
    .single()

  if (clientError || !client) throw new Error('No client record found yet.')

  const { data: card, error: cardError } = await supabase
    .from('loyalty_cards')
    .select('id, status')
    .eq('client_id', client.id)
    .eq('status', 'active')
    .maybeSingle()

  const activeCard = cardError ? null : card
  const { count } = activeCard
    ? await supabase.from('stamps').select('id', { count: 'exact', head: true }).eq('card_id', activeCard.id)
    : { count: 10 }

  return { client, card: activeCard, stampCount: count || 0 }
}

export async function getClientVouchers() {
  const profile = await getProfile()
  if (!profile) return []

  if (isDemoMode) {
    const store = ensureDemoStore()
    const client = store.clients.find((candidate) => candidate.profile_id === profile.id && candidate.active)
    if (!client) return []

    return store.vouchers
      .filter((voucher) => voucher.client_id === client.id && voucher.status === 'unused')
      .sort((a, b) => new Date(b.issued_at).getTime() - new Date(a.issued_at).getTime())
  }

  const { data: client, error: clientError } = await supabase
    .from('clients')
    .select('id')
    .eq('profile_id', profile.id)
    .single()

  if (clientError || !client) return []

  const { data, error } = await supabase
    .from('vouchers')
    .select('voucher_code, status')
    .eq('client_id', client.id)
    .eq('status', 'unused')
    .order('issued_at', { ascending: false })

  if (error) return []
  return data || []
}
