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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      branding_configs: {
        Row: {
          created_at: string
          custom_logo_url: string | null
          organization_id: string
          primary_color: string
          report_footer_text: string | null
          secondary_color: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          custom_logo_url?: string | null
          organization_id: string
          primary_color?: string
          report_footer_text?: string | null
          secondary_color?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          custom_logo_url?: string | null
          organization_id?: string
          primary_color?: string
          report_footer_text?: string | null
          secondary_color?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "branding_configs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      checkout_orders: {
        Row: {
          amount: number
          billing_cycle: Database["public"]["Enums"]["billing_cycle"]
          created_at: string
          discount: number
          gateway_reference: string | null
          id: string
          organization_id: string
          payment_method: Database["public"]["Enums"]["payment_method"]
          plan_tier: Database["public"]["Enums"]["plan_tier"]
          status: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          billing_cycle: Database["public"]["Enums"]["billing_cycle"]
          created_at?: string
          discount?: number
          gateway_reference?: string | null
          id?: string
          organization_id: string
          payment_method: Database["public"]["Enums"]["payment_method"]
          plan_tier: Database["public"]["Enums"]["plan_tier"]
          status?: string
        }
        Update: {
          amount?: number
          billing_cycle?: Database["public"]["Enums"]["billing_cycle"]
          created_at?: string
          discount?: number
          gateway_reference?: string | null
          id?: string
          organization_id?: string
          payment_method?: Database["public"]["Enums"]["payment_method"]
          plan_tier?: Database["public"]["Enums"]["plan_tier"]
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "checkout_orders_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      companies: {
        Row: {
          annual_revenue: number
          client_code: string | null
          cnpj: string
          created_at: string
          credit_supplier_ratio: number
          customer_profile: Database["public"]["Enums"]["customer_profile"]
          data_source: string
          eligible_purchases: number
          hybrid_simples_enabled: boolean
          id: string
          missing_documents: NonNullable<Json>
          net_margin_pct: number | null
          organization_id: string
          price_pass_through_base: number
          rate_reduction: number
          recent_cash_refund: boolean
          sector: string
          selective_tax_applicable: boolean
          simples_effective_rate: number | null
          tax_regime: Database["public"]["Enums"]["tax_regime"]
          trade_name: string
          weighted_reduction: number | null
        }
        ComputedFields: never
        Insert: {
          annual_revenue: number
          client_code?: string | null
          cnpj: string
          created_at?: string
          credit_supplier_ratio?: number
          customer_profile?: Database["public"]["Enums"]["customer_profile"]
          data_source?: string
          eligible_purchases?: number
          hybrid_simples_enabled?: boolean
          id?: string
          missing_documents?: NonNullable<Json>
          net_margin_pct?: number | null
          organization_id: string
          price_pass_through_base?: number
          rate_reduction?: number
          recent_cash_refund?: boolean
          sector: string
          selective_tax_applicable?: boolean
          simples_effective_rate?: number | null
          tax_regime: Database["public"]["Enums"]["tax_regime"]
          trade_name: string
          weighted_reduction?: number | null
        }
        Update: {
          annual_revenue?: number
          client_code?: string | null
          cnpj?: string
          created_at?: string
          credit_supplier_ratio?: number
          customer_profile?: Database["public"]["Enums"]["customer_profile"]
          data_source?: string
          eligible_purchases?: number
          hybrid_simples_enabled?: boolean
          id?: string
          missing_documents?: NonNullable<Json>
          net_margin_pct?: number | null
          organization_id?: string
          price_pass_through_base?: number
          rate_reduction?: number
          recent_cash_refund?: boolean
          sector?: string
          selective_tax_applicable?: boolean
          simples_effective_rate?: number | null
          tax_regime?: Database["public"]["Enums"]["tax_regime"]
          trade_name?: string
          weighted_reduction?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "companies_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      income_simulations: {
        Row: {
          company_id: string | null
          created_at: string
          created_by: string | null
          id: string
          inputs: Json
          organization_id: string
          summary: Json
          title: string
        }
        Insert: {
          company_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          inputs: Json
          organization_id: string
          summary?: Json
          title: string
        }
        Update: {
          company_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          inputs?: Json
          organization_id?: string
          summary?: Json
          title?: string
        }
        Relationships: []
      }
      invoices: {
        Row: {
          access_key: string
          cancelled: boolean
          company_id: string
          counterpart_doc: string | null
          counterpart_name: string | null
          created_at: string
          id: string
          issue_date: string
          issuer_crt: number | null
          items: NonNullable<Json>
          kind: string
          model: string
          number: string | null
          organization_id: string
          taxes: NonNullable<Json>
          total: number
        }
        ComputedFields: never
        Insert: {
          access_key: string
          cancelled?: boolean
          company_id: string
          counterpart_doc?: string | null
          counterpart_name?: string | null
          created_at?: string
          id?: string
          issue_date: string
          issuer_crt?: number | null
          items?: NonNullable<Json>
          kind: string
          model: string
          number?: string | null
          organization_id: string
          taxes?: NonNullable<Json>
          total: number
        }
        Update: {
          access_key?: string
          cancelled?: boolean
          company_id?: string
          counterpart_doc?: string | null
          counterpart_name?: string | null
          created_at?: string
          id?: string
          issue_date?: string
          issuer_crt?: number | null
          items?: NonNullable<Json>
          kind?: string
          model?: string
          number?: string | null
          organization_id?: string
          taxes?: NonNullable<Json>
          total?: number
        }
        Relationships: [
          {
            foreignKeyName: "invoices_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_members: {
        Row: {
          created_at: string
          organization_id: string
          role: Database["public"]["Enums"]["member_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          organization_id: string
          role?: Database["public"]["Enums"]["member_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          organization_id?: string
          role?: Database["public"]["Enums"]["member_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_members_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          billing_cycle: Database["public"]["Enums"]["billing_cycle"]
          created_at: string
          gateway_customer_id: string | null
          gateway_subscription_id: string | null
          id: string
          is_accounting_firm: boolean
          name: string
          plan_tier: Database["public"]["Enums"]["plan_tier"]
          subscription_status: Database["public"]["Enums"]["subscription_status"]
          trial_ends_at: string | null
        }
        ComputedFields: never
        Insert: {
          billing_cycle?: Database["public"]["Enums"]["billing_cycle"]
          created_at?: string
          gateway_customer_id?: string | null
          gateway_subscription_id?: string | null
          id?: string
          is_accounting_firm?: boolean
          name: string
          plan_tier?: Database["public"]["Enums"]["plan_tier"]
          subscription_status?: Database["public"]["Enums"]["subscription_status"]
          trial_ends_at?: string | null
        }
        Update: {
          billing_cycle?: Database["public"]["Enums"]["billing_cycle"]
          created_at?: string
          gateway_customer_id?: string | null
          gateway_subscription_id?: string | null
          id?: string
          is_accounting_firm?: boolean
          name?: string
          plan_tier?: Database["public"]["Enums"]["plan_tier"]
          subscription_status?: Database["public"]["Enums"]["subscription_status"]
          trial_ends_at?: string | null
        }
        Relationships: []
      }
      payment_methods: {
        Row: {
          card_brand: string | null
          card_exp: string | null
          card_last4: string | null
          created_at: string
          gateway_token: string | null
          holder_name: string | null
          method: Database["public"]["Enums"]["payment_method"]
          organization_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          card_brand?: string | null
          card_exp?: string | null
          card_last4?: string | null
          created_at?: string
          gateway_token?: string | null
          holder_name?: string | null
          method: Database["public"]["Enums"]["payment_method"]
          organization_id: string
          updated_at?: string
        }
        Update: {
          card_brand?: string | null
          card_exp?: string | null
          card_last4?: string | null
          created_at?: string
          gateway_token?: string | null
          holder_name?: string | null
          method?: Database["public"]["Enums"]["payment_method"]
          organization_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_methods_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          document: string | null
          full_name: string | null
          id: string
          is_admin: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          document?: string | null
          full_name?: string | null
          id: string
          is_admin?: boolean
        }
        Update: {
          created_at?: string
          document?: string | null
          full_name?: string | null
          id?: string
          is_admin?: boolean
        }
        Relationships: []
      }
      scenarios: {
        Row: {
          company_id: string
          created_at: string
          credit_loss_pct: number
          custom_cbs_rate: number | null
          custom_ibs_rate: number | null
          id: string
          name: string
          price_pass_through_pct: number
          split_payment_enabled: boolean
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          credit_loss_pct?: number
          custom_cbs_rate?: number | null
          custom_ibs_rate?: number | null
          id?: string
          name: string
          price_pass_through_pct?: number
          split_payment_enabled?: boolean
        }
        Update: {
          company_id?: string
          created_at?: string
          credit_loss_pct?: number
          custom_cbs_rate?: number | null
          custom_ibs_rate?: number | null
          id?: string
          name?: string
          price_pass_through_pct?: number
          split_payment_enabled?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "scenarios_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_requests: {
        Row: {
          billing_cycle: Database["public"]["Enums"]["billing_cycle"] | null
          created_at: string
          id: string
          kind: string
          organization_id: string
          plan_tier: Database["public"]["Enums"]["plan_tier"] | null
          reason: string | null
          requested_by: string
          status: string
        }
        ComputedFields: never
        Insert: {
          billing_cycle?: Database["public"]["Enums"]["billing_cycle"] | null
          created_at?: string
          id?: string
          kind: string
          organization_id: string
          plan_tier?: Database["public"]["Enums"]["plan_tier"] | null
          reason?: string | null
          requested_by?: string
          status?: string
        }
        Update: {
          billing_cycle?: Database["public"]["Enums"]["billing_cycle"] | null
          created_at?: string
          id?: string
          kind?: string
          organization_id?: string
          plan_tier?: Database["public"]["Enums"]["plan_tier"] | null
          reason?: string | null
          requested_by?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscription_requests_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      tax_parameters: {
        Row: {
          cbs_ref_rate: number
          created_at: string
          ibs_ref_rate: number
          id: string
          is_editable_by_user: boolean
          is_rate: number
          organization_id: string | null
          year: number
        }
        ComputedFields: never
        Insert: {
          cbs_ref_rate: number
          created_at?: string
          ibs_ref_rate: number
          id?: string
          is_editable_by_user?: boolean
          is_rate?: number
          organization_id?: string | null
          year: number
        }
        Update: {
          cbs_ref_rate?: number
          created_at?: string
          ibs_ref_rate?: number
          id?: string
          is_editable_by_user?: boolean
          is_rate?: number
          organization_id?: string | null
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "tax_parameters_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      can_add_company: { Args: { org: string }; Returns: boolean }
      company_in_org: {
        Args: { company: string; org: string }
        Returns: boolean
      }
      is_member: { Args: { org: string }; Returns: boolean }
      is_org_admin: { Args: { org: string }; Returns: boolean }
      org_has_tier: {
        Args: { minimo: Database["public"]["Enums"]["plan_tier"]; org: string }
        Returns: boolean
      }
    }
    Enums: {
      billing_cycle: "mensal" | "anual"
      customer_profile: "b2b" | "b2c" | "misto"
      member_role: "owner" | "admin" | "member"
      payment_method: "pix" | "credito" | "debito" | "boleto"
      plan_tier: "basica" | "intermediaria" | "pro"
      subscription_status:
        | "pendente"
        | "ativa"
        | "inadimplente"
        | "cancelada"
        | "teste"
      tax_regime: "mei" | "simples" | "presumido" | "real"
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
  public: {
    Enums: {
      billing_cycle: ["mensal", "anual"],
      customer_profile: ["b2b", "b2c", "misto"],
      member_role: ["owner", "admin", "member"],
      payment_method: ["pix", "credito", "debito", "boleto"],
      plan_tier: ["basica", "intermediaria", "pro"],
      subscription_status: [
        "pendente",
        "ativa",
        "inadimplente",
        "cancelada",
        "teste",
      ],
      tax_regime: ["mei", "simples", "presumido", "real"],
    },
  },
} as const


// Atalhos usados em lib/data.ts (mantidos fora do bloco gerado; recolocar ao regenerar os tipos)
export type CompanyRow = Tables<'companies'>
export type InvoiceRow = Tables<'invoices'>
export type IncomeSimulationRow = Tables<'income_simulations'>
