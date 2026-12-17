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
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      active_sessions: {
        Row: {
          created_at: string
          device_hash: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_hash: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          device_hash?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      admin_notification_prefs: {
        Row: {
          created_at: string
          milestone: boolean
          new_user: boolean
          sale: boolean
          support_ticket: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          milestone?: boolean
          new_user?: boolean
          sale?: boolean
          support_ticket?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          milestone?: boolean
          new_user?: boolean
          sale?: boolean
          support_ticket?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      admin_notification_reads: {
        Row: {
          id: string
          notification_id: string
          read_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          notification_id: string
          read_at?: string
          user_id: string
        }
        Update: {
          id?: string
          notification_id?: string
          read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_notification_reads_notification_id_fkey"
            columns: ["notification_id"]
            isOneToOne: false
            referencedRelation: "admin_notifications"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_notifications: {
        Row: {
          created_at: string
          id: string
          link: string | null
          message: string | null
          metadata: NonNullable<Json>
          reference_id: string | null
          severity: string
          title: string
          type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          link?: string | null
          message?: string | null
          metadata?: NonNullable<Json>
          reference_id?: string | null
          severity?: string
          title: string
          type: string
        }
        Update: {
          created_at?: string
          id?: string
          link?: string | null
          message?: string | null
          metadata?: NonNullable<Json>
          reference_id?: string | null
          severity?: string
          title?: string
          type?: string
        }
        Relationships: []
      }
      ai_usage_logs: {
        Row: {
          assistant: string | null
          cost_usd: number | null
          created_at: string
          function_name: string
          id: string
          input_tokens: number | null
          latency_ms: number | null
          metadata: Json | null
          model: string | null
          output_tokens: number | null
          status: string | null
          total_tokens: number | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          assistant?: string | null
          cost_usd?: number | null
          created_at?: string
          function_name: string
          id?: string
          input_tokens?: number | null
          latency_ms?: number | null
          metadata?: Json | null
          model?: string | null
          output_tokens?: number | null
          status?: string | null
          total_tokens?: number | null
          user_id?: string | null
        }
        Update: {
          assistant?: string | null
          cost_usd?: number | null
          created_at?: string
          function_name?: string
          id?: string
          input_tokens?: number | null
          latency_ms?: number | null
          metadata?: Json | null
          model?: string | null
          output_tokens?: number | null
          status?: string | null
          total_tokens?: number | null
          user_id?: string | null
        }
        Relationships: []
      }
      announcements: {
        Row: {
          active: boolean
          body: string | null
          created_at: string
          created_by: string | null
          cta_label: string | null
          cta_url: string | null
          ends_at: string | null
          id: string
          starts_at: string
          target: string
          target_value: string | null
          title: string
          updated_at: string
          variant: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          body?: string | null
          created_at?: string
          created_by?: string | null
          cta_label?: string | null
          cta_url?: string | null
          ends_at?: string | null
          id?: string
          starts_at?: string
          target?: string
          target_value?: string | null
          title: string
          updated_at?: string
          variant?: string
        }
        Update: {
          active?: boolean
          body?: string | null
          created_at?: string
          created_by?: string | null
          cta_label?: string | null
          cta_url?: string | null
          ends_at?: string | null
          id?: string
          starts_at?: string
          target?: string
          target_value?: string | null
          title?: string
          updated_at?: string
          variant?: string
        }
        Relationships: []
      }
      audit_log: {
        Row: {
          action: string
          admin_id: string
          created_at: string
          id: string
          ip_address: string | null
          metadata: Json | null
          target_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_id: string
          created_at?: string
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          target_user_id?: string | null
        }
        Update: {
          action?: string
          admin_id?: string
          created_at?: string
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          target_user_id?: string | null
        }
        Relationships: []
      }
      bird_webhook_events: {
        Row: {
          id: string
          received_at: string
          type: string
        }
        ComputedFields: never
        Insert: {
          id: string
          received_at?: string
          type: string
        }
        Update: {
          id?: string
          received_at?: string
          type?: string
        }
        Relationships: []
      }
      black_recovery_emails: {
        Row: {
          email: string
          id: string
          outcome: string
          purchase_id: string | null
          sent_at: string
          step: string
        }
        ComputedFields: never
        Insert: {
          email: string
          id?: string
          outcome?: string
          purchase_id?: string | null
          sent_at?: string
          step: string
        }
        Update: {
          email?: string
          id?: string
          outcome?: string
          purchase_id?: string | null
          sent_at?: string
          step?: string
        }
        Relationships: []
      }
      case_folders: {
        Row: {
          color: string | null
          created_at: string
          id: string
          name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          color?: string | null
          created_at?: string
          id?: string
          name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          color?: string | null
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      cases: {
        Row: {
          chief_complaint: string | null
          consultation_audio_paths: string[]
          consultation_date: string
          created_at: string
          folder_id: string | null
          id: string
          notes: string | null
          patient_id: string | null
          status: string | null
          tags: string[] | null
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          chief_complaint?: string | null
          consultation_audio_paths?: string[]
          consultation_date?: string
          created_at?: string
          folder_id?: string | null
          id?: string
          notes?: string | null
          patient_id?: string | null
          status?: string | null
          tags?: string[] | null
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          chief_complaint?: string | null
          consultation_audio_paths?: string[]
          consultation_date?: string
          created_at?: string
          folder_id?: string | null
          id?: string
          notes?: string | null
          patient_id?: string | null
          status?: string | null
          tags?: string[] | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cases_folder_id_fkey"
            columns: ["folder_id"]
            isOneToOne: false
            referencedRelation: "case_folders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cases_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      commercial_policy: {
        Row: {
          created_at: string
          current_monthly_price_cents: number
          current_yearly_price_cents: number
          effective_at: string
          future_monthly_price_cents: number | null
          future_yearly_price_cents: number | null
          id: string
          legacy_full_access_until: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_monthly_price_cents: number
          current_yearly_price_cents: number
          effective_at: string
          future_monthly_price_cents?: number | null
          future_yearly_price_cents?: number | null
          id: string
          legacy_full_access_until: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          current_monthly_price_cents?: number
          current_yearly_price_cents?: number
          effective_at?: string
          future_monthly_price_cents?: number | null
          future_yearly_price_cents?: number | null
          id?: string
          legacy_full_access_until?: string
          updated_at?: string
        }
        Relationships: []
      }
      conversations: {
        Row: {
          agent_type: string
          case_id: string | null
          created_at: string
          id: string
          last_message: string | null
          name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          agent_type: string
          case_id?: string | null
          created_at?: string
          id?: string
          last_message?: string | null
          name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          agent_type?: string
          case_id?: string | null
          created_at?: string
          id?: string
          last_message?: string | null
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversations_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "cases"
            referencedColumns: ["id"]
          },
        ]
      }
      courtesy_access: {
        Row: {
          created_at: string
          expires_at: string | null
          granted_by: string
          id: string
          reason: string | null
          referral_id: string | null
          source: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string | null
          granted_by: string
          id?: string
          reason?: string | null
          referral_id?: string | null
          source?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string | null
          granted_by?: string
          id?: string
          reason?: string | null
          referral_id?: string | null
          source?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      evidences: {
        Row: {
          author: string | null
          case_id: string | null
          confidence_score: number | null
          content: string | null
          created_at: string
          document_date: string | null
          file_path: string | null
          file_size: number | null
          id: string
          is_active: boolean | null
          metadata: Json | null
          origin: string | null
          source_type: string | null
          tags: string[] | null
          title: string
          type: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          author?: string | null
          case_id?: string | null
          confidence_score?: number | null
          content?: string | null
          created_at?: string
          document_date?: string | null
          file_path?: string | null
          file_size?: number | null
          id?: string
          is_active?: boolean | null
          metadata?: Json | null
          origin?: string | null
          source_type?: string | null
          tags?: string[] | null
          title: string
          type: string
          updated_at?: string
          user_id: string
        }
        Update: {
          author?: string | null
          case_id?: string | null
          confidence_score?: number | null
          content?: string | null
          created_at?: string
          document_date?: string | null
          file_path?: string | null
          file_size?: number | null
          id?: string
          is_active?: boolean | null
          metadata?: Json | null
          origin?: string | null
          source_type?: string | null
          tags?: string[] | null
          title?: string
          type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "evidences_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "cases"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_requests: {
        Row: {
          case_id: string | null
          cid_code: string | null
          clinical_indication: string | null
          completed_date: string | null
          created_at: string
          exams: NonNullable<Json>
          id: string
          observations: string | null
          patient_id: string
          priority: string
          request_number: string
          requested_date: string
          results_url: string | null
          scheduled_date: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          case_id?: string | null
          cid_code?: string | null
          clinical_indication?: string | null
          completed_date?: string | null
          created_at?: string
          exams?: NonNullable<Json>
          id?: string
          observations?: string | null
          patient_id: string
          priority?: string
          request_number: string
          requested_date?: string
          results_url?: string | null
          scheduled_date?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          case_id?: string | null
          cid_code?: string | null
          clinical_indication?: string | null
          completed_date?: string | null
          created_at?: string
          exams?: NonNullable<Json>
          id?: string
          observations?: string | null
          patient_id?: string
          priority?: string
          request_number?: string
          requested_date?: string
          results_url?: string | null
          scheduled_date?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "exam_requests_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "cases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_requests_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      feature_flags: {
        Row: {
          created_at: string
          description: string | null
          disabled_users: string[]
          enabled_global: boolean
          enabled_users: string[]
          key: string
          rollout_pct: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          disabled_users?: string[]
          enabled_global?: boolean
          enabled_users?: string[]
          key: string
          rollout_pct?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          description?: string | null
          disabled_users?: string[]
          enabled_global?: boolean
          enabled_users?: string[]
          key?: string
          rollout_pct?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      intern_campaign_signups: {
        Row: {
          campaign: string
          city: string
          converted_user_id: string | null
          courtesy_granted_at: string | null
          created_at: string
          current_period: string
          email: string
          full_name: string
          graduation_year: number
          id: string
          medical_school: string
          phone: string
          state: string
          utm: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          campaign?: string
          city: string
          converted_user_id?: string | null
          courtesy_granted_at?: string | null
          created_at?: string
          current_period: string
          email: string
          full_name: string
          graduation_year: number
          id?: string
          medical_school: string
          phone: string
          state: string
          utm?: NonNullable<Json>
        }
        Update: {
          campaign?: string
          city?: string
          converted_user_id?: string | null
          courtesy_granted_at?: string | null
          created_at?: string
          current_period?: string
          email?: string
          full_name?: string
          graduation_year?: number
          id?: string
          medical_school?: string
          phone?: string
          state?: string
          utm?: NonNullable<Json>
        }
        Relationships: []
      }
      leads: {
        Row: {
          converted_user_id: string | null
          created_at: string
          crm: string | null
          crm_state: string | null
          email: string
          full_name: string
          id: string
          phone: string
          referrer: string | null
          source: string
          updated_at: string
          utm: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          converted_user_id?: string | null
          created_at?: string
          crm?: string | null
          crm_state?: string | null
          email: string
          full_name: string
          id?: string
          phone: string
          referrer?: string | null
          source?: string
          updated_at?: string
          utm?: NonNullable<Json>
        }
        Update: {
          converted_user_id?: string | null
          created_at?: string
          crm?: string | null
          crm_state?: string | null
          email?: string
          full_name?: string
          id?: string
          phone?: string
          referrer?: string | null
          source?: string
          updated_at?: string
          utm?: NonNullable<Json>
        }
        Relationships: []
      }
      legacy_trial_invites: {
        Row: {
          claimed_at: string | null
          created_at: string
          dismissed_at: string | null
          email: string | null
          email_sent_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string | null
          created_at?: string
          dismissed_at?: string | null
          email?: string | null
          email_sent_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          claimed_at?: string | null
          created_at?: string
          dismissed_at?: string | null
          email?: string | null
          email_sent_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      login_challenges: {
        Row: {
          attempts: number
          code_hash: string
          consumed_at: string | null
          created_at: string
          device_hash: string
          expires_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          code_hash: string
          consumed_at?: string | null
          created_at?: string
          device_hash: string
          expires_at: string
          id?: string
          user_id: string
        }
        Update: {
          attempts?: number
          code_hash?: string
          consumed_at?: string | null
          created_at?: string
          device_hash?: string
          expires_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      medical_documents: {
        Row: {
          case_id: string | null
          cid_code: string | null
          content: string
          created_at: string
          diagnosis: string | null
          document_number: string
          document_type: string
          id: string
          observations: string | null
          patient_id: string
          pdf_url: string | null
          status: string
          title: string
          updated_at: string
          user_id: string
          validity_days: number | null
        }
        ComputedFields: never
        Insert: {
          case_id?: string | null
          cid_code?: string | null
          content: string
          created_at?: string
          diagnosis?: string | null
          document_number: string
          document_type: string
          id?: string
          observations?: string | null
          patient_id: string
          pdf_url?: string | null
          status?: string
          title: string
          updated_at?: string
          user_id: string
          validity_days?: number | null
        }
        Update: {
          case_id?: string | null
          cid_code?: string | null
          content?: string
          created_at?: string
          diagnosis?: string | null
          document_number?: string
          document_type?: string
          id?: string
          observations?: string | null
          patient_id?: string
          pdf_url?: string | null
          status?: string
          title?: string
          updated_at?: string
          user_id?: string
          validity_days?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "medical_documents_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "cases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "medical_documents_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          audio_url: string | null
          content: string
          conversation_id: string
          created_at: string
          id: string
          metadata: NonNullable<Json>
          role: string
          transcription: string | null
        }
        ComputedFields: never
        Insert: {
          audio_url?: string | null
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          role: string
          transcription?: string | null
        }
        Update: {
          audio_url?: string | null
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          role?: string
          transcription?: string | null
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
      note_versions: {
        Row: {
          content: string
          created_at: string
          id: string
          note_id: string
          title: string
          version_number: number
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          note_id: string
          title: string
          version_number: number
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          note_id?: string
          title?: string
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "note_versions_note_id_fkey"
            columns: ["note_id"]
            isOneToOne: false
            referencedRelation: "notes"
            referencedColumns: ["id"]
          },
        ]
      }
      notes: {
        Row: {
          content: string
          created_at: string
          folder: string | null
          folder_id: string | null
          id: string
          locked: boolean
          pinned: boolean
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content?: string
          created_at?: string
          folder?: string | null
          folder_id?: string | null
          id?: string
          locked?: boolean
          pinned?: boolean
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          folder?: string | null
          folder_id?: string | null
          id?: string
          locked?: boolean
          pinned?: boolean
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notes_folder_id_fkey"
            columns: ["folder_id"]
            isOneToOne: false
            referencedRelation: "vault_folders"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          message: string
          read: boolean
          reference_id: string | null
          reference_type: string | null
          title: string
          type: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message: string
          read?: boolean
          reference_id?: string | null
          reference_type?: string | null
          title: string
          type?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          read?: boolean
          reference_id?: string | null
          reference_type?: string | null
          title?: string
          type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      page_views: {
        Row: {
          country: string | null
          created_at: string
          device: string | null
          id: string
          path: string
          referrer: string | null
          session_id: string | null
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          country?: string | null
          created_at?: string
          device?: string | null
          id?: string
          path: string
          referrer?: string | null
          session_id?: string | null
          user_agent?: string | null
        }
        Update: {
          country?: string | null
          created_at?: string
          device?: string | null
          id?: string
          path?: string
          referrer?: string | null
          session_id?: string | null
          user_agent?: string | null
        }
        Relationships: []
      }
      patient_records: {
        Row: {
          content: string
          created_at: string
          id: string
          patient_id: string
          source_assistant: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          patient_id: string
          source_assistant?: string | null
          title: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          patient_id?: string
          source_assistant?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "patient_records_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      patients: {
        Row: {
          address: string | null
          allergies: string | null
          archived: boolean | null
          city: string | null
          clinical_tags: string[]
          cpf: string | null
          created_at: string
          date_of_birth: string | null
          email: string | null
          id: string
          name: string
          notes: string | null
          phone: string | null
          postal_code: string | null
          sex: string | null
          state: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          allergies?: string | null
          archived?: boolean | null
          city?: string | null
          clinical_tags?: string[]
          cpf?: string | null
          created_at?: string
          date_of_birth?: string | null
          email?: string | null
          id?: string
          name: string
          notes?: string | null
          phone?: string | null
          postal_code?: string | null
          sex?: string | null
          state?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          address?: string | null
          allergies?: string | null
          archived?: boolean | null
          city?: string | null
          clinical_tags?: string[]
          cpf?: string | null
          created_at?: string
          date_of_birth?: string | null
          email?: string | null
          id?: string
          name?: string
          notes?: string | null
          phone?: string | null
          postal_code?: string | null
          sex?: string | null
          state?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      prescription_library: {
        Row: {
          cid_code: string | null
          content: string
          created_at: string
          id: string
          indication: string | null
          is_favorite: boolean
          source: string | null
          source_assistant: string | null
          tags: string[] | null
          title: string
          updated_at: string
          use_count: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cid_code?: string | null
          content?: string
          created_at?: string
          id?: string
          indication?: string | null
          is_favorite?: boolean
          source?: string | null
          source_assistant?: string | null
          tags?: string[] | null
          title: string
          updated_at?: string
          use_count?: number
          user_id: string
        }
        Update: {
          cid_code?: string | null
          content?: string
          created_at?: string
          id?: string
          indication?: string | null
          is_favorite?: boolean
          source?: string | null
          source_assistant?: string | null
          tags?: string[] | null
          title?: string
          updated_at?: string
          use_count?: number
          user_id?: string
        }
        Relationships: []
      }
      prescription_templates: {
        Row: {
          created_at: string
          id: string
          medications: NonNullable<Json>
          name: string
          observations: string | null
          updated_at: string
          use_count: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          medications?: NonNullable<Json>
          name: string
          observations?: string | null
          updated_at?: string
          use_count?: number
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          medications?: NonNullable<Json>
          name?: string
          observations?: string | null
          updated_at?: string
          use_count?: number
          user_id?: string
        }
        Relationships: []
      }
      prescriptions: {
        Row: {
          case_id: string | null
          cid_code: string | null
          created_at: string
          diagnosis: string | null
          id: string
          medications: NonNullable<Json>
          observations: string | null
          patient_id: string
          pdf_url: string | null
          prescription_number: string
          signature_id: string | null
          signature_metadata: Json | null
          signed_pdf_url: string | null
          status: string
          updated_at: string
          user_id: string
          validity_days: number
        }
        ComputedFields: never
        Insert: {
          case_id?: string | null
          cid_code?: string | null
          created_at?: string
          diagnosis?: string | null
          id?: string
          medications?: NonNullable<Json>
          observations?: string | null
          patient_id: string
          pdf_url?: string | null
          prescription_number: string
          signature_id?: string | null
          signature_metadata?: Json | null
          signed_pdf_url?: string | null
          status?: string
          updated_at?: string
          user_id: string
          validity_days?: number
        }
        Update: {
          case_id?: string | null
          cid_code?: string | null
          created_at?: string
          diagnosis?: string | null
          id?: string
          medications?: NonNullable<Json>
          observations?: string | null
          patient_id?: string
          pdf_url?: string | null
          prescription_number?: string
          signature_id?: string | null
          signature_metadata?: Json | null
          signed_pdf_url?: string | null
          status?: string
          updated_at?: string
          user_id?: string
          validity_days?: number
        }
        Relationships: [
          {
            foreignKeyName: "prescriptions_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "cases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prescriptions_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          address: string | null
          avatar_url: string | null
          bio: string | null
          city: string | null
          clinic_name: string | null
          clinic_phone: string | null
          cpf: string | null
          created_at: string
          crm: string | null
          crm_state: string | null
          current_period: string | null
          date_of_birth: string | null
          full_name: string | null
          gender: string | null
          graduation_year: number | null
          id: string
          letterhead_logo_url: string | null
          medical_school: string | null
          phone: string | null
          postal_code: string | null
          professional_status: string
          rqe: string | null
          specialty: string | null
          state: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          avatar_url?: string | null
          bio?: string | null
          city?: string | null
          clinic_name?: string | null
          clinic_phone?: string | null
          cpf?: string | null
          created_at?: string
          crm?: string | null
          crm_state?: string | null
          current_period?: string | null
          date_of_birth?: string | null
          full_name?: string | null
          gender?: string | null
          graduation_year?: number | null
          id: string
          letterhead_logo_url?: string | null
          medical_school?: string | null
          phone?: string | null
          postal_code?: string | null
          professional_status?: string
          rqe?: string | null
          specialty?: string | null
          state?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          avatar_url?: string | null
          bio?: string | null
          city?: string | null
          clinic_name?: string | null
          clinic_phone?: string | null
          cpf?: string | null
          created_at?: string
          crm?: string | null
          crm_state?: string | null
          current_period?: string | null
          date_of_birth?: string | null
          full_name?: string | null
          gender?: string | null
          graduation_year?: number | null
          id?: string
          letterhead_logo_url?: string | null
          medical_school?: string | null
          phone?: string | null
          postal_code?: string | null
          professional_status?: string
          rqe?: string | null
          specialty?: string | null
          state?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      prompt_library_items: {
        Row: {
          author_id: string
          author_name: string
          author_specialty: string
          category: string
          content: string
          created_at: string
          description: string
          hidden: boolean
          id: string
          kind: string
          model: string | null
          rating_avg: number
          rating_count: number
          title: string
          updated_at: string
          use_count: number
        }
        ComputedFields: never
        Insert: {
          author_id: string
          author_name?: string
          author_specialty?: string
          category?: string
          content: string
          created_at?: string
          description?: string
          hidden?: boolean
          id?: string
          kind: string
          model?: string | null
          rating_avg?: number
          rating_count?: number
          title: string
          updated_at?: string
          use_count?: number
        }
        Update: {
          author_id?: string
          author_name?: string
          author_specialty?: string
          category?: string
          content?: string
          created_at?: string
          description?: string
          hidden?: boolean
          id?: string
          kind?: string
          model?: string | null
          rating_avg?: number
          rating_count?: number
          title?: string
          updated_at?: string
          use_count?: number
        }
        Relationships: []
      }
      prompt_library_ratings: {
        Row: {
          created_at: string
          item_id: string
          stars: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          item_id: string
          stars: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          item_id?: string
          stars?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "prompt_library_ratings_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "prompt_library_items"
            referencedColumns: ["id"]
          },
        ]
      }
      rate_limits: {
        Row: {
          created_at: string | null
          fingerprint: string | null
          function_name: string
          id: string
          request_count: number | null
          updated_at: string | null
          user_id: string
          window_start: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          fingerprint?: string | null
          function_name: string
          id?: string
          request_count?: number | null
          updated_at?: string | null
          user_id: string
          window_start?: string | null
        }
        Update: {
          created_at?: string | null
          fingerprint?: string | null
          function_name?: string
          id?: string
          request_count?: number | null
          updated_at?: string | null
          user_id?: string
          window_start?: string | null
        }
        Relationships: []
      }
      referral_codes: {
        Row: {
          code: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      referral_settings: {
        Row: {
          active: boolean
          block_existing_referrers: boolean
          created_at: string
          id: number
          lead_reward_enabled: boolean
          max_rewards_per_referrer: number
          referred_discount_percent: number
          referred_stripe_coupon: string
          referrer_reward_days: number
          require_crm: boolean
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          block_existing_referrers?: boolean
          created_at?: string
          id?: number
          lead_reward_enabled?: boolean
          max_rewards_per_referrer?: number
          referred_discount_percent?: number
          referred_stripe_coupon?: string
          referrer_reward_days?: number
          require_crm?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          active?: boolean
          block_existing_referrers?: boolean
          created_at?: string
          id?: number
          lead_reward_enabled?: boolean
          max_rewards_per_referrer?: number
          referred_discount_percent?: number
          referred_stripe_coupon?: string
          referrer_reward_days?: number
          require_crm?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      referrals: {
        Row: {
          blocked_reason: string | null
          code: string
          created_at: string
          id: string
          ip_address: string | null
          referred_crm: string | null
          referred_email: string | null
          referred_user_id: string | null
          referrer_id: string
          reward_applied_at: string | null
          reward_credit_days: number | null
          reward_type: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          blocked_reason?: string | null
          code: string
          created_at?: string
          id?: string
          ip_address?: string | null
          referred_crm?: string | null
          referred_email?: string | null
          referred_user_id?: string | null
          referrer_id: string
          reward_applied_at?: string | null
          reward_credit_days?: number | null
          reward_type?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          blocked_reason?: string | null
          code?: string
          created_at?: string
          id?: string
          ip_address?: string | null
          referred_crm?: string | null
          referred_email?: string | null
          referred_user_id?: string | null
          referrer_id?: string
          reward_applied_at?: string | null
          reward_credit_days?: number | null
          reward_type?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      security_events: {
        Row: {
          created_at: string
          event_type: string
          excerpt: string | null
          fingerprint: string | null
          function_name: string
          id: string
          ip_address: string | null
          metadata: NonNullable<Json>
          pattern_matched: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_type?: string
          excerpt?: string | null
          fingerprint?: string | null
          function_name: string
          id?: string
          ip_address?: string | null
          metadata?: NonNullable<Json>
          pattern_matched?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          event_type?: string
          excerpt?: string | null
          fingerprint?: string | null
          function_name?: string
          id?: string
          ip_address?: string | null
          metadata?: NonNullable<Json>
          pattern_matched?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      stripe_one_time_purchases: {
        Row: {
          access_end: string | null
          access_period: string | null
          access_start: string | null
          acquisition_source: string | null
          amount_cents: number | null
          boleto_expires_at: string | null
          boleto_reminders_sent: string[]
          boleto_voucher_url: string | null
          campaign: string | null
          checkout_session_id: string
          checkout_status: string
          created_at: string
          currency: string | null
          email: string | null
          id: string
          last_event_id: string | null
          paid_at: string | null
          payment_category: string
          payment_intent_id: string | null
          payment_method: string
          plan: string
          recovered_from_purchase_id: string | null
          recovery_status: string
          recovery_updated_at: string | null
          recovery_updated_by: string | null
          recovery_url: string | null
          replaced_subscription_ids: string[]
          status: string
          stripe_customer_id: string | null
          updated_at: string
          user_id: string | null
          utm_campaign: string | null
          utm_source: string | null
        }
        ComputedFields: never
        Insert: {
          access_end?: string | null
          access_period?: string | null
          access_start?: string | null
          acquisition_source?: string | null
          amount_cents?: number | null
          boleto_expires_at?: string | null
          boleto_reminders_sent?: string[]
          boleto_voucher_url?: string | null
          campaign?: string | null
          checkout_session_id: string
          checkout_status?: string
          created_at?: string
          currency?: string | null
          email?: string | null
          id?: string
          last_event_id?: string | null
          paid_at?: string | null
          payment_category?: string
          payment_intent_id?: string | null
          payment_method?: string
          plan?: string
          recovered_from_purchase_id?: string | null
          recovery_status?: string
          recovery_updated_at?: string | null
          recovery_updated_by?: string | null
          recovery_url?: string | null
          replaced_subscription_ids?: string[]
          status?: string
          stripe_customer_id?: string | null
          updated_at?: string
          user_id?: string | null
          utm_campaign?: string | null
          utm_source?: string | null
        }
        Update: {
          access_end?: string | null
          access_period?: string | null
          access_start?: string | null
          acquisition_source?: string | null
          amount_cents?: number | null
          boleto_expires_at?: string | null
          boleto_reminders_sent?: string[]
          boleto_voucher_url?: string | null
          campaign?: string | null
          checkout_session_id?: string
          checkout_status?: string
          created_at?: string
          currency?: string | null
          email?: string | null
          id?: string
          last_event_id?: string | null
          paid_at?: string | null
          payment_category?: string
          payment_intent_id?: string | null
          payment_method?: string
          plan?: string
          recovered_from_purchase_id?: string | null
          recovery_status?: string
          recovery_updated_at?: string | null
          recovery_updated_by?: string | null
          recovery_url?: string | null
          replaced_subscription_ids?: string[]
          status?: string
          stripe_customer_id?: string | null
          updated_at?: string
          user_id?: string | null
          utm_campaign?: string | null
          utm_source?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stripe_one_time_purchases_recovered_from_purchase_id_fkey"
            columns: ["recovered_from_purchase_id"]
            isOneToOne: false
            referencedRelation: "stripe_one_time_purchases"
            referencedColumns: ["id"]
          },
        ]
      }
      stripe_subscriptions: {
        Row: {
          billing_interval: string | null
          cancel_at_period_end: boolean
          canceled_at: string | null
          created_at: string
          currency: string | null
          current_period_end: string | null
          current_period_start: string | null
          last_event_id: string | null
          last_payment_failed_at: string | null
          last_payment_succeeded_at: string | null
          monthly_amount_cents: number | null
          past_due_since: string | null
          price_id: string | null
          product_id: string | null
          status: string
          stripe_customer_id: string
          stripe_subscription_id: string
          synced_at: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          billing_interval?: string | null
          cancel_at_period_end?: boolean
          canceled_at?: string | null
          created_at?: string
          currency?: string | null
          current_period_end?: string | null
          current_period_start?: string | null
          last_event_id?: string | null
          last_payment_failed_at?: string | null
          last_payment_succeeded_at?: string | null
          monthly_amount_cents?: number | null
          past_due_since?: string | null
          price_id?: string | null
          product_id?: string | null
          status: string
          stripe_customer_id: string
          stripe_subscription_id: string
          synced_at?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          billing_interval?: string | null
          cancel_at_period_end?: boolean
          canceled_at?: string | null
          created_at?: string
          currency?: string | null
          current_period_end?: string | null
          current_period_start?: string | null
          last_event_id?: string | null
          last_payment_failed_at?: string | null
          last_payment_succeeded_at?: string | null
          monthly_amount_cents?: number | null
          past_due_since?: string | null
          price_id?: string | null
          product_id?: string | null
          status?: string
          stripe_customer_id?: string
          stripe_subscription_id?: string
          synced_at?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      stripe_webhook_events: {
        Row: {
          attempts: number
          created_at: string
          event_type: string
          last_error: string | null
          processed_at: string | null
          status: string
          stripe_event_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          event_type: string
          last_error?: string | null
          processed_at?: string | null
          status: string
          stripe_event_id: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          created_at?: string
          event_type?: string
          last_error?: string | null
          processed_at?: string | null
          status?: string
          stripe_event_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      studio_assistants: {
        Row: {
          created_at: string
          id: string
          instructions: string
          model: string
          name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          instructions?: string
          model: string
          name: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          instructions?: string
          model?: string
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      studio_threads: {
        Row: {
          assistant_id: string | null
          created_at: string
          id: string
          messages: NonNullable<Json>
          model: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assistant_id?: string | null
          created_at?: string
          id?: string
          messages?: NonNullable<Json>
          model: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          assistant_id?: string | null
          created_at?: string
          id?: string
          messages?: NonNullable<Json>
          model?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      support_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          read_at: string | null
          sender_id: string | null
          sender_type: string
          ticket_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          read_at?: string | null
          sender_id?: string | null
          sender_type: string
          ticket_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          read_at?: string | null
          sender_id?: string | null
          sender_type?: string
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_messages_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      support_tickets: {
        Row: {
          ai_context_snapshot: Json | null
          assigned_to: string | null
          category: string
          created_at: string
          first_response_at: string | null
          id: string
          last_message_at: string
          priority: string
          resolved_at: string | null
          status: string
          subject: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ai_context_snapshot?: Json | null
          assigned_to?: string | null
          category?: string
          created_at?: string
          first_response_at?: string | null
          id?: string
          last_message_at?: string
          priority?: string
          resolved_at?: string | null
          status?: string
          subject: string
          updated_at?: string
          user_id: string
        }
        Update: {
          ai_context_snapshot?: Json | null
          assigned_to?: string | null
          category?: string
          created_at?: string
          first_response_at?: string | null
          id?: string
          last_message_at?: string
          priority?: string
          resolved_at?: string | null
          status?: string
          subject?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
      trusted_devices: {
        Row: {
          created_at: string
          device_hash: string
          expires_at: string
          id: string
          label: string | null
          last_used_at: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_hash: string
          expires_at?: string
          id?: string
          label?: string | null
          last_used_at?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          device_hash?: string
          expires_at?: string
          id?: string
          label?: string | null
          last_used_at?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_access: {
        Row: {
          created_at: string
          paid_access_until: string | null
          trial_consumed_at: string
          trial_ends_at: string
          trial_source: string
          trial_started_at: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          paid_access_until?: string | null
          trial_consumed_at: string
          trial_ends_at: string
          trial_source?: string
          trial_started_at: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          paid_access_until?: string | null
          trial_consumed_at?: string
          trial_ends_at?: string
          trial_source?: string
          trial_started_at?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_feedback: {
        Row: {
          assistant: string | null
          comment: string | null
          created_at: string
          id: string
          rating: number
          session_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assistant?: string | null
          comment?: string | null
          created_at?: string
          id?: string
          rating: number
          session_id?: string | null
          user_id: string
        }
        Update: {
          assistant?: string | null
          comment?: string | null
          created_at?: string
          id?: string
          rating?: number
          session_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_lifecycle_email_events: {
        Row: {
          attempts: number
          claimed_at: string
          created_at: string
          event_type: string
          id: string
          last_error: string | null
          sent_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          claimed_at?: string
          created_at?: string
          event_type: string
          id?: string
          last_error?: string | null
          sent_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          attempts?: number
          claimed_at?: string
          created_at?: string
          event_type?: string
          id?: string
          last_error?: string | null
          sent_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_onboarding: {
        Row: {
          answers: NonNullable<Json>
          completed_at: string | null
          created_at: string
          primary_goal: string | null
          primary_goals: string[]
          primary_path: string | null
          recommended_tools: string[]
          routine_pain: string | null
          routine_pains: string[]
          updated_at: string
          user_id: string
          work_setting: string | null
          work_settings: string[]
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          completed_at?: string | null
          created_at?: string
          primary_goal?: string | null
          primary_goals?: string[]
          primary_path?: string | null
          recommended_tools?: string[]
          routine_pain?: string | null
          routine_pains?: string[]
          updated_at?: string
          user_id: string
          work_setting?: string | null
          work_settings?: string[]
        }
        Update: {
          answers?: NonNullable<Json>
          completed_at?: string | null
          created_at?: string
          primary_goal?: string | null
          primary_goals?: string[]
          primary_path?: string | null
          recommended_tools?: string[]
          routine_pain?: string | null
          routine_pains?: string[]
          updated_at?: string
          user_id?: string
          work_setting?: string | null
          work_settings?: string[]
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      vault_files: {
        Row: {
          created_at: string
          folder_id: string | null
          id: string
          mime_type: string | null
          name: string
          pinned: boolean
          size_bytes: number | null
          storage_path: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          folder_id?: string | null
          id?: string
          mime_type?: string | null
          name: string
          pinned?: boolean
          size_bytes?: number | null
          storage_path: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          folder_id?: string | null
          id?: string
          mime_type?: string | null
          name?: string
          pinned?: boolean
          size_bytes?: number | null
          storage_path?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vault_files_folder_id_fkey"
            columns: ["folder_id"]
            isOneToOne: false
            referencedRelation: "vault_folders"
            referencedColumns: ["id"]
          },
        ]
      }
      vault_folders: {
        Row: {
          color: string
          created_at: string
          id: string
          is_favorite: boolean
          name: string
          sort_order: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          id?: string
          is_favorite?: boolean
          name: string
          sort_order?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          is_favorite?: boolean
          name?: string
          sort_order?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ward_admissions: {
        Row: {
          admitted_on: string
          bed_id: string | null
          comorbidities: string | null
          created_at: string
          date_of_birth: string | null
          discharge_summary: string | null
          discharged_on: string | null
          id: string
          main_diagnosis: string | null
          notes: string | null
          patient_name: string
          record_number: string | null
          status: string
          unit_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admitted_on?: string
          bed_id?: string | null
          comorbidities?: string | null
          created_at?: string
          date_of_birth?: string | null
          discharge_summary?: string | null
          discharged_on?: string | null
          id?: string
          main_diagnosis?: string | null
          notes?: string | null
          patient_name: string
          record_number?: string | null
          status?: string
          unit_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          admitted_on?: string
          bed_id?: string | null
          comorbidities?: string | null
          created_at?: string
          date_of_birth?: string | null
          discharge_summary?: string | null
          discharged_on?: string | null
          id?: string
          main_diagnosis?: string | null
          notes?: string | null
          patient_name?: string
          record_number?: string | null
          status?: string
          unit_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ward_admissions_bed_id_fkey"
            columns: ["bed_id"]
            isOneToOne: false
            referencedRelation: "ward_beds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ward_admissions_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "ward_units"
            referencedColumns: ["id"]
          },
        ]
      }
      ward_beds: {
        Row: {
          created_at: string
          id: string
          label: string
          sort_order: number
          unit_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          label: string
          sort_order?: number
          unit_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          label?: string
          sort_order?: number
          unit_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ward_beds_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "ward_units"
            referencedColumns: ["id"]
          },
        ]
      }
      ward_movements: {
        Row: {
          admission_id: string
          created_at: string
          from_bed_id: string | null
          from_label: string | null
          id: string
          reason: string | null
          to_bed_id: string | null
          to_label: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admission_id: string
          created_at?: string
          from_bed_id?: string | null
          from_label?: string | null
          id?: string
          reason?: string | null
          to_bed_id?: string | null
          to_label?: string | null
          user_id: string
        }
        Update: {
          admission_id?: string
          created_at?: string
          from_bed_id?: string | null
          from_label?: string | null
          id?: string
          reason?: string | null
          to_bed_id?: string | null
          to_label?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ward_movements_admission_id_fkey"
            columns: ["admission_id"]
            isOneToOne: false
            referencedRelation: "ward_admissions"
            referencedColumns: ["id"]
          },
        ]
      }
      ward_round_items: {
        Row: {
          goal: string
          alerts: NonNullable<Json>
          tasks: NonNullable<Json>
          safety: NonNullable<Json>
          evidence: NonNullable<Json>
          resolved: NonNullable<Json>
          unit_label: string | null
          approved_at: string | null
          admission_id: string | null
          applied_to_round_at: string | null
          bed_label: string | null
          content: string
          created_at: string
          id: string
          patient_label: string | null
          round_date: string
          session_id: string
          topics: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          goal?: string
          alerts?: NonNullable<Json>
          tasks?: NonNullable<Json>
          safety?: NonNullable<Json>
          evidence?: NonNullable<Json>
          resolved?: NonNullable<Json>
          unit_label?: string | null
          approved_at?: string | null
          admission_id?: string | null
          applied_to_round_at?: string | null
          bed_label?: string | null
          content?: string
          created_at?: string
          id?: string
          patient_label?: string | null
          round_date?: string
          session_id: string
          topics?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          goal?: string
          alerts?: NonNullable<Json>
          tasks?: NonNullable<Json>
          safety?: NonNullable<Json>
          evidence?: NonNullable<Json>
          resolved?: NonNullable<Json>
          unit_label?: string | null
          approved_at?: string | null
          admission_id?: string | null
          applied_to_round_at?: string | null
          bed_label?: string | null
          content?: string
          created_at?: string
          id?: string
          patient_label?: string | null
          round_date?: string
          session_id?: string
          topics?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ward_round_items_admission_id_fkey"
            columns: ["admission_id"]
            isOneToOne: false
            referencedRelation: "ward_admissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ward_round_items_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "ward_round_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      ward_round_sessions: {
        Row: {
          unit_ids: string[]
          plan: NonNullable<Json>
          team: NonNullable<Json>
          marks: NonNullable<Json>
          speakers: NonNullable<Json>
          source: string
          audio_expires_at: string | null
          audio_purged_at: string | null
          audio_paths: string[]
          consent_confirmed_at: string
          created_at: string
          duration_seconds: number
          ended_at: string | null
          error_message: string | null
          id: string
          part_transcripts: NonNullable<Json>
          round_date: string
          started_at: string
          status: string
          transcript: string
          unit_id: string | null
          unit_name: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          unit_ids?: string[]
          plan?: NonNullable<Json>
          team?: NonNullable<Json>
          marks?: NonNullable<Json>
          speakers?: NonNullable<Json>
          source?: string
          audio_expires_at?: string | null
          audio_purged_at?: string | null
          audio_paths?: string[]
          consent_confirmed_at?: string
          created_at?: string
          duration_seconds?: number
          ended_at?: string | null
          error_message?: string | null
          id?: string
          part_transcripts?: NonNullable<Json>
          round_date?: string
          started_at?: string
          status?: string
          transcript?: string
          unit_id?: string | null
          unit_name?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          unit_ids?: string[]
          plan?: NonNullable<Json>
          team?: NonNullable<Json>
          marks?: NonNullable<Json>
          speakers?: NonNullable<Json>
          source?: string
          audio_expires_at?: string | null
          audio_purged_at?: string | null
          audio_paths?: string[]
          consent_confirmed_at?: string
          created_at?: string
          duration_seconds?: number
          ended_at?: string | null
          error_message?: string | null
          id?: string
          part_transcripts?: NonNullable<Json>
          round_date?: string
          started_at?: string
          status?: string
          transcript?: string
          unit_id?: string | null
          unit_name?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ward_round_sessions_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "ward_units"
            referencedColumns: ["id"]
          },
        ]
      }
      ward_rounds: {
        Row: {
          admission_id: string
          content: string
          created_at: string
          id: string
          origin: string
          round_date: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admission_id: string
          content?: string
          created_at?: string
          id?: string
          origin?: string
          round_date?: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          admission_id?: string
          content?: string
          created_at?: string
          id?: string
          origin?: string
          round_date?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ward_rounds_admission_id_fkey"
            columns: ["admission_id"]
            isOneToOne: false
            referencedRelation: "ward_admissions"
            referencedColumns: ["id"]
          },
        ]
      }
      ward_units: {
        Row: {
          created_at: string
          id: string
          kind: string
          name: string
          sort_order: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind?: string
          name: string
          sort_order?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          name?: string
          sort_order?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      whatsapp_opt_outs: {
        Row: {
          created_at: string
          phone_e164: string
          source: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          phone_e164: string
          source?: string
        }
        Update: {
          created_at?: string
          phone_e164?: string
          source?: string
        }
        Relationships: []
      }
      whatsapp_recovery_contacts: {
        Row: {
          closed_at: string | null
          converted_at: string | null
          entered_at: string
          id: string
          last_inbound_at: string | null
          last_inbound_text: string | null
          last_sent_at: string | null
          last_step: number
          note: string | null
          phone_e164: string
          segment: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          converted_at?: string | null
          entered_at?: string
          id?: string
          last_inbound_at?: string | null
          last_inbound_text?: string | null
          last_sent_at?: string | null
          last_step?: number
          note?: string | null
          phone_e164: string
          segment: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          closed_at?: string | null
          converted_at?: string | null
          entered_at?: string
          id?: string
          last_inbound_at?: string | null
          last_inbound_text?: string | null
          last_sent_at?: string | null
          last_step?: number
          note?: string | null
          phone_e164?: string
          segment?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      whatsapp_recovery_messages: {
        Row: {
          bird_message_id: string | null
          contact_id: string
          created_at: string
          delivered_at: string | null
          error_code: string | null
          error_message: string | null
          id: string
          read_at: string | null
          sent_at: string | null
          status: string
          step: number
          template_slug: string
          triggered_by: string
        }
        ComputedFields: never
        Insert: {
          bird_message_id?: string | null
          contact_id: string
          created_at?: string
          delivered_at?: string | null
          error_code?: string | null
          error_message?: string | null
          id?: string
          read_at?: string | null
          sent_at?: string | null
          status?: string
          step: number
          template_slug: string
          triggered_by?: string
        }
        Update: {
          bird_message_id?: string | null
          contact_id?: string
          created_at?: string
          delivered_at?: string | null
          error_code?: string | null
          error_message?: string | null
          id?: string
          read_at?: string | null
          sent_at?: string | null
          status?: string
          step?: number
          template_slug?: string
          triggered_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_recovery_messages_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_recovery_contacts"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      cleanup_old_rate_limits: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      create_admin_notification: {
        Args: {
          p_link?: string
          p_message?: string
          p_metadata?: Json
          p_reference_id?: string
          p_severity?: string
          p_title: string
          p_type: string
        }
        Returns: string
      }
      create_notification: {
        Args: {
          p_message: string
          p_reference_id?: string
          p_reference_type?: string
          p_title: string
          p_type?: string
          p_user_id: string
        }
        Returns: string
      }
      generate_document_number: { Args: { doc_type: string }; Returns: string }
      generate_exam_request_number: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      generate_prescription_number: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_public_referral_settings: {
        Args: Record<PropertyKey, never>
        Returns: {
          active: boolean
          max_rewards_per_referrer: number
          referred_discount_percent: number
          referrer_reward_days: number
        }[]
      }
      has_active_courtesy: { Args: { _user_id: string }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      intern_spots_taken: { Args: Record<PropertyKey, never>; Returns: number }
      is_feature_enabled: { Args: { _key: string }; Returns: boolean }
      is_staff: { Args: { _user_id: string }; Returns: boolean }
      prompt_library_count_use: { Args: { p_item: string }; Returns: undefined }
      prompt_library_set_hidden: {
        Args: { p_hidden: boolean; p_item: string }
        Returns: undefined
      }
      search_cases: {
        Args: { search_query: string; user_uuid: string }
        Returns: {
          chief_complaint: string
          created_at: string
          id: string
          notes: string
          patient_name: string
          rank: number
          status: string
          tags: string[]
          title: string
          updated_at: string
        }[]
      }
      submit_intern_signup: {
        Args: {
          p_city: string
          p_current_period: string
          p_email: string
          p_full_name: string
          p_graduation_year: number
          p_medical_school: string
          p_phone: string
          p_state: string
          p_utm?: Json
        }
        Returns: {
          already: boolean
          queue_position: number
        }[]
      }
    }
    Enums: {
      app_role: "admin" | "user" | "support"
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
      app_role: ["admin", "user", "support"],
    },
  },
} as const
