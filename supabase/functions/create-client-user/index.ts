import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

type CreateClientPayload = {
  full_name?: string
  phone?: string
  email?: string
  password?: string
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
    },
  })
}

async function findUserByEmail(supabaseAdmin: ReturnType<typeof createClient>, email: string) {
  let page = 1

  while (page < 20) {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 1000 })
    if (error) throw error

    const user = data.users.find((candidate) => candidate.email?.toLowerCase() === email.toLowerCase())
    if (user) return user
    if (data.users.length < 1000) return null
    page += 1
  }

  return null
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')
    const serviceRoleKey = Deno.env.get('SHROOMIES_SERVICE_ROLE_KEY')

    // SUPABASE_SERVICE_ROLE_KEY is required here because creating confirmed
    // Auth users is an admin operation. Store it only as a Supabase Edge
    // Function secret. Never place the service role key in the React frontend,
    // Vite env files, browser code, or GitHub Pages.
    if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
      return jsonResponse({ error: 'Edge Function secrets are not configured.' }, 500)
    }

    const authHeader = request.headers.get('Authorization')
    if (!authHeader) return jsonResponse({ error: 'Missing authorization header.' }, 401)

    const supabaseUser = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    })
    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey)

    const {
      data: { user: caller },
      error: callerError,
    } = await supabaseUser.auth.getUser()

    if (callerError || !caller) return jsonResponse({ error: 'You must be logged in.' }, 401)

    const { data: callerProfile, error: callerProfileError } = await supabaseAdmin
      .from('profiles')
      .select('id, role')
      .eq('id', caller.id)
      .single()

    if (callerProfileError || callerProfile?.role !== 'owner') {
      return jsonResponse({ error: 'Only owner users can create clients.' }, 403)
    }

    const payload = (await request.json()) as CreateClientPayload
    const fullName = payload.full_name?.trim()
    const phone = payload.phone?.trim() || ''
    const email = payload.email?.trim().toLowerCase()
    const password = payload.password || ''

    if (!fullName || !email || !password) {
      return jsonResponse({ error: 'Full name, email, and password are required.' }, 400)
    }

    let clientAuthUser = await findUserByEmail(supabaseAdmin, email)

    if (clientAuthUser) {
      const { data, error } = await supabaseAdmin.auth.admin.updateUserById(clientAuthUser.id, {
        password,
        email_confirm: true,
        user_metadata: {
          full_name: fullName,
          phone,
          role: 'client',
        },
      })

      if (error) throw error
      clientAuthUser = data.user
    } else {
      const { data, error } = await supabaseAdmin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: fullName,
          phone,
          role: 'client',
        },
      })

      if (error) throw error
      clientAuthUser = data.user
    }

    const { error: profileError } = await supabaseAdmin.from('profiles').upsert({
      id: clientAuthUser.id,
      full_name: fullName,
      phone,
      role: 'client',
    })

    if (profileError) throw profileError

    const { data: existingClient, error: existingClientError } = await supabaseAdmin
      .from('clients')
      .select('id')
      .eq('profile_id', clientAuthUser.id)
      .maybeSingle()

    if (existingClientError) throw existingClientError

    let client
    if (existingClient) {
      const { data, error } = await supabaseAdmin
        .from('clients')
        .update({
          name: fullName,
          phone,
          email,
          active: true,
        })
        .eq('id', existingClient.id)
        .select('id, name, phone, email, active, created_at')
        .single()

      if (error) throw error
      client = data
    } else {
      const { data, error } = await supabaseAdmin
        .from('clients')
        .insert({
          profile_id: clientAuthUser.id,
          name: fullName,
          phone,
          email,
          active: true,
          created_by: caller.id,
        })
        .select('id, name, phone, email, active, created_at')
        .single()

      if (error) throw error
      client = data
    }

    const { data: activeCard, error: activeCardError } = await supabaseAdmin
      .from('loyalty_cards')
      .select('id')
      .eq('client_id', client.id)
      .eq('status', 'active')
      .maybeSingle()

    if (activeCardError) throw activeCardError

    if (!activeCard) {
      const { error: cardError } = await supabaseAdmin.from('loyalty_cards').insert({
        client_id: client.id,
        status: 'active',
      })

      if (cardError) throw cardError
    }

    return jsonResponse({
      client,
      auth_user: {
        id: clientAuthUser.id,
        email: clientAuthUser.email,
        email_confirmed_at: clientAuthUser.email_confirmed_at,
      },
    })
  } catch (error) {
    return jsonResponse({ error: error.message || 'Client creation failed.' }, 500)
  }
})
