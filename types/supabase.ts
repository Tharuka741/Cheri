export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      account_deletion_tokens: {
        Row: {
          created_at: string
          expires_at: string
          token_hash: string
          used_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          expires_at: string
          token_hash: string
          used_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          token_hash?: string
          used_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      coin_ledger: {
        Row: {
          created_at: string
          delta: number
          id: number
          lot_id: string | null
          message_id: string | null
          note: string | null
          order_id: string | null
          reason: string
          user_id: string
        }
        Insert: {
          created_at?: string
          delta: number
          id?: never
          lot_id?: string | null
          message_id?: string | null
          note?: string | null
          order_id?: string | null
          reason: string
          user_id: string
        }
        Update: {
          created_at?: string
          delta?: number
          id?: never
          lot_id?: string | null
          message_id?: string | null
          note?: string | null
          order_id?: string | null
          reason?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "coin_ledger_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: false
            referencedRelation: "coin_lots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coin_ledger_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      coin_lots: {
        Row: {
          amount: number
          created_at: string
          expires_at: string | null
          id: string
          is_bonus: boolean
          note: string | null
          order_id: string | null
          remaining: number
          source: string
          user_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          expires_at?: string | null
          id?: string
          is_bonus: boolean
          note?: string | null
          order_id?: string | null
          remaining: number
          source: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          expires_at?: string | null
          id?: string
          is_bonus?: boolean
          note?: string | null
          order_id?: string | null
          remaining?: number
          source?: string
          user_id?: string
        }
        Relationships: []
      }
      companions: {
        Row: {
          avatar: string
          backstory: string | null
          created_at: string
          featured_companion_id: string | null
          id: string
          last_morning_greeting_date: string | null
          last_night_greeting_date: string | null
          last_proactive_at: string | null
          memory: Json | null
          memory_digested_through: string | null
          name: string
          personality: Database["public"]["Enums"]["personality_id"]
          updated_at: string
          user_id: string
        }
        Insert: {
          avatar: string
          backstory?: string | null
          created_at?: string
          featured_companion_id?: string | null
          id?: string
          last_morning_greeting_date?: string | null
          last_night_greeting_date?: string | null
          last_proactive_at?: string | null
          memory?: Json | null
          memory_digested_through?: string | null
          name: string
          personality: Database["public"]["Enums"]["personality_id"]
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar?: string
          backstory?: string | null
          created_at?: string
          featured_companion_id?: string | null
          id?: string
          last_morning_greeting_date?: string | null
          last_night_greeting_date?: string | null
          last_proactive_at?: string | null
          memory?: Json | null
          memory_digested_through?: string | null
          name?: string
          personality?: Database["public"]["Enums"]["personality_id"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "companions_memory_digested_through_fkey"
            columns: ["memory_digested_through"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          companion_id: string
          created_at: string
          id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          companion_id: string
          created_at?: string
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          companion_id?: string
          created_at?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversations_companion_id_fkey"
            columns: ["companion_id"]
            isOneToOne: true
            referencedRelation: "companions"
            referencedColumns: ["id"]
          },
        ]
      }
      guest_claim_tickets: {
        Row: {
          anonymous_user_id: string
          claimed_at: string | null
          created_at: string
          expires_at: string
          permanent_user_id: string
        }
        Insert: {
          anonymous_user_id: string
          claimed_at?: string | null
          created_at?: string
          expires_at: string
          permanent_user_id: string
        }
        Update: {
          anonymous_user_id?: string
          claimed_at?: string | null
          created_at?: string
          expires_at?: string
          permanent_user_id?: string
        }
        Relationships: []
      }
      login_claim_tokens: {
        Row: {
          anonymous_user_id: string
          created_at: string
          expires_at: string
          token: string
          used_at: string | null
        }
        Insert: {
          anonymous_user_id: string
          created_at?: string
          expires_at: string
          token?: string
          used_at?: string | null
        }
        Update: {
          anonymous_user_id?: string
          created_at?: string
          expires_at?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      messages: {
        Row: {
          answered_at: string | null
          content: string
          conversation_id: string
          created_at: string
          group_id: string | null
          id: string
          read_at: string | null
          sender: string
          user_id: string
        }
        Insert: {
          answered_at?: string | null
          content: string
          conversation_id: string
          created_at?: string
          group_id?: string | null
          id?: string
          read_at?: string | null
          sender: string
          user_id: string
        }
        Update: {
          answered_at?: string | null
          content?: string
          conversation_id?: string
          created_at?: string
          group_id?: string | null
          id?: string
          read_at?: string | null
          sender?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_customers: {
        Row: {
          created_at: string
          customer_id: string
          environment: string
          provider: string
          user_id: string
        }
        Insert: {
          created_at?: string
          customer_id: string
          environment?: string
          provider?: string
          user_id: string
        }
        Update: {
          created_at?: string
          customer_id?: string
          environment?: string
          provider?: string
          user_id?: string
        }
        Relationships: []
      }
      payment_orders: {
        Row: {
          amount_lkr: number
          bonus_coins: number
          coins: number
          created_at: string
          currency: string
          environment: string
          id: string
          last_error: string | null
          method: string
          pack_id: string
          paid_at: string | null
          provider_state: string | null
          provider_transaction_id: string | null
          refunded_at: string | null
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          amount_lkr: number
          bonus_coins?: number
          coins: number
          created_at?: string
          currency?: string
          environment?: string
          id?: string
          last_error?: string | null
          method?: string
          pack_id: string
          paid_at?: string | null
          provider_state?: string | null
          provider_transaction_id?: string | null
          refunded_at?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_lkr?: number
          bonus_coins?: number
          coins?: number
          created_at?: string
          currency?: string
          environment?: string
          id?: string
          last_error?: string | null
          method?: string
          pack_id?: string
          paid_at?: string | null
          provider_state?: string | null
          provider_transaction_id?: string | null
          refunded_at?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          age_confirmed_at: string | null
          created_at: string
          email_verified_at: string | null
          id: string
          preferred_language: string
        }
        Insert: {
          age_confirmed_at?: string | null
          created_at?: string
          email_verified_at?: string | null
          id: string
          preferred_language?: string
        }
        Update: {
          age_confirmed_at?: string | null
          created_at?: string
          email_verified_at?: string | null
          id?: string
          preferred_language?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      _reassign_guest_data: {
        Args: { p_dest: string; p_source: string }
        Returns: Json
      }
      admin_adjust_coins: {
        Args: { p_delta: number; p_note: string; p_user_id: string }
        Returns: number
      }
      begin_guest_claim_for_login: { Args: never; Returns: string }
      claim_pending_signup: { Args: never; Returns: Json }
      claim_via_login_token: { Args: { p_token: string }; Returns: Json }
      record_companion_messages: {
        Args: {
          p_answered_ids: string[]
          p_conversation_id: string
          p_texts: string[]
          p_user_id: string
        }
        Returns: number
      }
      fulfil_payment_order: {
        Args: {
          p_amount_cents: number
          p_currency: string
          p_order_id: string
          p_provider_transaction_id: string
        }
        Returns: Json
      }
      refund_payment_order: {
        Args: { p_force?: boolean; p_note: string; p_order_id: string }
        Returns: number
      }
      refund_message_coins: {
        Args: { p_message_ids: string[]; p_user_id: string }
        Returns: number
      }
      register_signup_claim: {
        Args: { p_anonymous_user_id: string; p_permanent_user_id: string }
        Returns: undefined
      }
    }
    Enums: {
      personality_id:
        | "sweetheart"
        | "companion"
        | "flirt"
        | "slow-burn"
        | "tsundere"
        | "brat"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      personality_id: [
        "sweetheart",
        "companion",
        "flirt",
        "slow-burn",
        "tsundere",
        "brat",
      ],
    },
  },
} as const
