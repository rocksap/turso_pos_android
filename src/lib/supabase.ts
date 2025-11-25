import { createClient } from '@supabase/supabase-js'

const storedAnon = typeof window !== 'undefined' ? window.localStorage.getItem('SB_ANON_KEY') : null

let supabaseKey = (storedAnon || (import.meta.env.VITE_SUPABASE_ANON_KEY as string))
let supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string)

if ((!supabaseUrl || supabaseUrl === 'undefined' || supabaseUrl === '') && supabaseKey) {
  try {
    const parts = supabaseKey.split('.')
    const b = (parts[1] || '').replace(/-/g, '+').replace(/_/g, '/')
    const pad = b.length % 4
    const b64 = pad ? b + '='.repeat(4 - pad) : b
    const payload = JSON.parse(typeof atob === 'function' ? atob(b64) : Buffer.from(b64, 'base64').toString('utf-8'))
    const ref = String(payload.ref || '')
    if (ref) {
      supabaseUrl = `https://${ref}.supabase.co`
    }
  } catch {}
}

export const supabase = createClient(supabaseUrl, supabaseKey)

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          name: string
          role: 'admin' | 'cashier' | 'owner'
          email: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          name: string
          role?: 'admin' | 'cashier' | 'owner'
          email: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          role?: 'admin' | 'cashier' | 'owner'
          email?: string
          created_at?: string
          updated_at?: string
        }
      }
      system_settings: {
        Row: {
          id: string
          setting_key: string
          setting_value: string
          description: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          setting_key: string
          setting_value: string
          description?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          setting_key?: string
          setting_value?: string
          description?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      menu_categories: {
        Row: {
          id: string
          name: string
          description: string | null
          created_at: string
        }
        Insert: {
          id?: string
          name: string
          description?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          name?: string
          description?: string | null
          created_at?: string
        }
      }
      menu_items: {
        Row: {
          id: string
          name: string
          category: 'coffee' | 'non_coffee' | 'food' | 'add_ons'
          price: number
          cost: number
          stock: number
          min_stock: number
          tax_rate: number | null
          description: string | null
          image_url: string | null
          is_available: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          category: 'coffee' | 'non_coffee' | 'food' | 'add_ons'
          price: number
          cost?: number
          stock?: number
          min_stock?: number
          tax_rate?: number | null
          description?: string | null
          image_url?: string | null
          is_available?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          category?: 'coffee' | 'non_coffee' | 'food' | 'add_ons'
          price?: number
          cost?: number
          stock?: number
          min_stock?: number
          tax_rate?: number | null
          description?: string | null
          image_url?: string | null
          is_available?: boolean
          created_at?: string
          updated_at?: string
        }
      }
      transactions: {
        Row: {
          id: string
          transaction_number: string
          subtotal: number
          tax_amount: number
          total: number
          payment_method: 'cash' | 'qris' | 'e_wallet'
          cashier_id: string
          customer_name: string | null
          notes: string | null
          created_at: string
        }
        Insert: {
          id?: string
          transaction_number: string
          subtotal: number
          tax_amount?: number
          total: number
          payment_method: 'cash' | 'qris' | 'e_wallet'
          cashier_id: string
          customer_name?: string | null
          notes?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          transaction_number?: string
          subtotal?: number
          tax_amount?: number
          total?: number
          payment_method?: 'cash' | 'qris' | 'e_wallet'
          cashier_id?: string
          customer_name?: string | null
          notes?: string | null
          created_at?: string
        }
      }
      transaction_items: {
        Row: {
          id: string
          transaction_id: string
          menu_item_id: string
          quantity: number
          unit_price: number
          subtotal: number
          notes: string | null
        }
        Insert: {
          id?: string
          transaction_id: string
          menu_item_id: string
          quantity: number
          unit_price: number
          subtotal: number
          notes?: string | null
        }
        Update: {
          id?: string
          transaction_id?: string
          menu_item_id?: string
          quantity?: number
          unit_price?: number
          subtotal?: number
          notes?: string | null
        }
      }
      daily_reports: {
        Row: {
          id: string
          date: string
          total_sales: number
          total_transactions: number
          total_items_sold: number
          best_selling_item_id: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          date: string
          total_sales?: number
          total_transactions?: number
          total_items_sold?: number
          best_selling_item_id?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          date?: string
          total_sales?: number
          total_transactions?: number
          total_items_sold?: number
          best_selling_item_id?: string | null
          created_at?: string
          updated_at?: string
        }
      }
    }
  }
}