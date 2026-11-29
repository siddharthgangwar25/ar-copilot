export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      audit_events: {
        Row: {
          actor_id: string | null;
          created_at: string;
          event_type: string;
          id: string;
          organization_id: string;
        };
        ComputedFields: never;
        Insert: {
          actor_id?: string | null;
          created_at?: string;
          event_type: string;
          id?: string;
          organization_id: string;
        };
        Update: {
          actor_id?: string | null;
          created_at?: string;
          event_type?: string;
          id?: string;
          organization_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "audit_events_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      communication_analyses: {
        Row: {
          balance_at_analysis: number;
          communication_id: string;
          created_at: string;
          decision: Json | null;
          degraded: boolean;
          input_tokens: number;
          invoice_id: string;
          model: string;
          organization_id: string;
          output_tokens: number;
          prompt_version: string;
          provider: string;
          result: Json | null;
          reviewed_at: string | null;
          reviewed_by: string | null;
          state: string;
        };
        ComputedFields: never;
        Insert: {
          balance_at_analysis: number;
          communication_id: string;
          created_at?: string;
          decision?: Json | null;
          degraded?: boolean;
          input_tokens?: number;
          invoice_id: string;
          model: string;
          organization_id: string;
          output_tokens?: number;
          prompt_version: string;
          provider: string;
          result?: Json | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          state?: string;
        };
        Update: {
          balance_at_analysis?: number;
          communication_id?: string;
          created_at?: string;
          decision?: Json | null;
          degraded?: boolean;
          input_tokens?: number;
          invoice_id?: string;
          model?: string;
          organization_id?: string;
          output_tokens?: number;
          prompt_version?: string;
          provider?: string;
          result?: Json | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          state?: string;
        };
        Relationships: [
          {
            foreignKeyName: "communication_analyses_organization_id_invoice_id_communic_fkey";
            columns: ["organization_id", "invoice_id", "communication_id"];
            isOneToOne: true;
            referencedRelation: "invoice_communications";
            referencedColumns: [
              "organization_id",
              "invoice_id",
              "communication_id",
            ];
          },
        ];
      };
      communication_events: {
        Row: {
          created_at: string;
          created_by: string;
          customer_id: string;
          direction: string;
          id: string;
          language: string;
          occurred_at: string;
          organization_id: string;
          sanitized_body: string;
          source: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by: string;
          customer_id: string;
          direction: string;
          id: string;
          language: string;
          occurred_at: string;
          organization_id: string;
          sanitized_body: string;
          source?: string;
        };
        Update: {
          created_at?: string;
          created_by?: string;
          customer_id?: string;
          direction?: string;
          id?: string;
          language?: string;
          occurred_at?: string;
          organization_id?: string;
          sanitized_body?: string;
          source?: string;
        };
        Relationships: [
          {
            foreignKeyName: "communication_events_organization_id_customer_id_fkey";
            columns: ["organization_id", "customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["organization_id", "id"];
          },
        ];
      };
      customers: {
        Row: {
          communication_tone: string | null;
          company_name: string;
          created_at: string;
          external_customer_id: string | null;
          id: string;
          notes: string | null;
          organization_id: string;
          preferred_language: string | null;
          primary_contact_email: string | null;
          primary_contact_name: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          communication_tone?: string | null;
          company_name: string;
          created_at?: string;
          external_customer_id?: string | null;
          id?: string;
          notes?: string | null;
          organization_id: string;
          preferred_language?: string | null;
          primary_contact_email?: string | null;
          primary_contact_name?: string | null;
          updated_at?: string;
        };
        Update: {
          communication_tone?: string | null;
          company_name?: string;
          created_at?: string;
          external_customer_id?: string | null;
          id?: string;
          notes?: string | null;
          organization_id?: string;
          preferred_language?: string | null;
          primary_contact_email?: string | null;
          primary_contact_name?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "customers_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      import_batches: {
        Row: {
          committed_at: string | null;
          created_at: string;
          created_by: string;
          id: string;
          organization_id: string;
          snapshot_at: string;
          source: string;
        };
        ComputedFields: never;
        Insert: {
          committed_at?: string | null;
          created_at?: string;
          created_by: string;
          id?: string;
          organization_id: string;
          snapshot_at: string;
          source: string;
        };
        Update: {
          committed_at?: string | null;
          created_at?: string;
          created_by?: string;
          id?: string;
          organization_id?: string;
          snapshot_at?: string;
          source?: string;
        };
        Relationships: [
          {
            foreignKeyName: "import_batches_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      import_rows: {
        Row: {
          batch_id: string;
          currency: string;
          customer_email: string;
          customer_name: string;
          disposition: string;
          due_date: string;
          expected_version: number | null;
          external_id: string;
          invoice_number: string;
          issue_date: string;
          line: number;
          organization_id: string;
          original_minor: number;
          outstanding_minor: number;
          reason: string | null;
          target_customer: string | null;
          target_invoice: string | null;
        };
        ComputedFields: never;
        Insert: {
          batch_id: string;
          currency: string;
          customer_email: string;
          customer_name: string;
          disposition?: string;
          due_date: string;
          expected_version?: number | null;
          external_id: string;
          invoice_number: string;
          issue_date: string;
          line: number;
          organization_id: string;
          original_minor: number;
          outstanding_minor: number;
          reason?: string | null;
          target_customer?: string | null;
          target_invoice?: string | null;
        };
        Update: {
          batch_id?: string;
          currency?: string;
          customer_email?: string;
          customer_name?: string;
          disposition?: string;
          due_date?: string;
          expected_version?: number | null;
          external_id?: string;
          invoice_number?: string;
          issue_date?: string;
          line?: number;
          organization_id?: string;
          original_minor?: number;
          outstanding_minor?: number;
          reason?: string | null;
          target_customer?: string | null;
          target_invoice?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "import_rows_organization_id_batch_id_fkey";
            columns: ["organization_id", "batch_id"];
            isOneToOne: false;
            referencedRelation: "import_batches";
            referencedColumns: ["organization_id", "id"];
          },
          {
            foreignKeyName: "import_rows_organization_id_batch_id_fkey";
            columns: ["organization_id", "batch_id"];
            isOneToOne: false;
            referencedRelation: "import_summaries";
            referencedColumns: ["organization_id", "id"];
          },
        ];
      };
      invoice_activity: {
        Row: {
          actor_id: string | null;
          command: Json | null;
          description: string;
          event_type: string;
          id: string;
          invoice_id: string;
          occurred_at: string;
          organization_id: string;
          request_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          actor_id?: string | null;
          command?: Json | null;
          description: string;
          event_type: string;
          id?: string;
          invoice_id: string;
          occurred_at?: string;
          organization_id: string;
          request_id?: string | null;
        };
        Update: {
          actor_id?: string | null;
          command?: Json | null;
          description?: string;
          event_type?: string;
          id?: string;
          invoice_id?: string;
          occurred_at?: string;
          organization_id?: string;
          request_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "invoice_activity_organization_id_invoice_id_fkey";
            columns: ["organization_id", "invoice_id"];
            isOneToOne: false;
            referencedRelation: "invoice_register";
            referencedColumns: ["organization_id", "id"];
          },
          {
            foreignKeyName: "invoice_activity_organization_id_invoice_id_fkey";
            columns: ["organization_id", "invoice_id"];
            isOneToOne: false;
            referencedRelation: "invoice_workflow";
            referencedColumns: ["organization_id", "id"];
          },
          {
            foreignKeyName: "invoice_activity_organization_id_invoice_id_fkey";
            columns: ["organization_id", "invoice_id"];
            isOneToOne: false;
            referencedRelation: "invoice_workflow_facts";
            referencedColumns: ["organization_id", "id"];
          },
          {
            foreignKeyName: "invoice_activity_organization_id_invoice_id_fkey";
            columns: ["organization_id", "invoice_id"];
            isOneToOne: false;
            referencedRelation: "invoices";
            referencedColumns: ["organization_id", "id"];
          },
        ];
      };
      invoice_blockers: {
        Row: {
          category: string;
          created_at: string;
          description: string;
          id: string;
          invoice_id: string;
          organization_id: string;
          resolved_at: string | null;
          source_communication_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          category: string;
          created_at?: string;
          description: string;
          id?: string;
          invoice_id: string;
          organization_id: string;
          resolved_at?: string | null;
          source_communication_id?: string | null;
        };
        Update: {
          category?: string;
          created_at?: string;
          description?: string;
          id?: string;
          invoice_id?: string;
          organization_id?: string;
          resolved_at?: string | null;
          source_communication_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "invoice_blockers_organization_id_invoice_id_fkey";
            columns: ["organization_id", "invoice_id"];
            isOneToOne: false;
            referencedRelation: "invoice_register";
            referencedColumns: ["organization_id", "id"];
          },
          {
            foreignKeyName: "invoice_blockers_organization_id_invoice_id_fkey";
            columns: ["organization_id", "invoice_id"];
            isOneToOne: false;
            referencedRelation: "invoice_workflow";
            referencedColumns: ["organization_id", "id"];
          },
          {
            foreignKeyName: "invoice_blockers_organization_id_invoice_id_fkey";
            columns: ["organization_id", "invoice_id"];
            isOneToOne: false;
            referencedRelation: "invoice_workflow_facts";
            referencedColumns: ["organization_id", "id"];
          },
          {
            foreignKeyName: "invoice_blockers_organization_id_invoice_id_fkey";
            columns: ["organization_id", "invoice_id"];
            isOneToOne: false;
            referencedRelation: "invoices";
            referencedColumns: ["organization_id", "id"];
          },
          {
            foreignKeyName: "invoice_blockers_organization_id_invoice_id_source_communi_fkey";
            columns: [
              "organization_id",
              "invoice_id",
              "source_communication_id",
            ];
            isOneToOne: false;
            referencedRelation: "invoice_communications";
            referencedColumns: [
              "organization_id",
              "invoice_id",
              "communication_id",
            ];
          },
        ];
      };
      invoice_communications: {
        Row: {
          communication_id: string;
          invoice_id: string;
          organization_id: string;
        };
        ComputedFields: never;
        Insert: {
          communication_id: string;
          invoice_id: string;
          organization_id: string;
        };
        Update: {
          communication_id?: string;
          invoice_id?: string;
          organization_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "invoice_communications_organization_id_communication_id_fkey";
            columns: ["organization_id", "communication_id"];
            isOneToOne: false;
            referencedRelation: "communication_events";
            referencedColumns: ["organization_id", "id"];
          },
          {
            foreignKeyName: "invoice_communications_organization_id_invoice_id_fkey";
            columns: ["organization_id", "invoice_id"];
            isOneToOne: false;
            referencedRelation: "invoice_register";
            referencedColumns: ["organization_id", "id"];
          },
          {
            foreignKeyName: "invoice_communications_organization_id_invoice_id_fkey";
            columns: ["organization_id", "invoice_id"];
            isOneToOne: false;
            referencedRelation: "invoice_workflow";
            referencedColumns: ["organization_id", "id"];
          },
          {
            foreignKeyName: "invoice_communications_organization_id_invoice_id_fkey";
            columns: ["organization_id", "invoice_id"];
            isOneToOne: false;
            referencedRelation: "invoice_workflow_facts";
            referencedColumns: ["organization_id", "id"];
          },
          {
            foreignKeyName: "invoice_communications_organization_id_invoice_id_fkey";
            columns: ["organization_id", "invoice_id"];
            isOneToOne: false;
            referencedRelation: "invoices";
            referencedColumns: ["organization_id", "id"];
          },
        ];
      };
      invoices: {
        Row: {
          created_at: string;
          currency: string;
          customer_id: string;
          due_date: string;
          external_invoice_id: string;
          id: string;
          invoice_number: string;
          issue_date: string;
          last_communication_at: string | null;
          last_followup_at: string | null;
          last_verified_at: string | null;
          organization_id: string;
          original_amount_minor: number;
          outstanding_amount_minor: number;
          payment_status: string;
          snoozed_until: string | null;
          source: string;
          source_updated_at: string | null;
          unanswered_followups: number;
          updated_at: string;
          version: number;
          workflow_status: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          currency: string;
          customer_id: string;
          due_date: string;
          external_invoice_id: string;
          id?: string;
          invoice_number: string;
          issue_date: string;
          last_communication_at?: string | null;
          last_followup_at?: string | null;
          last_verified_at?: string | null;
          organization_id: string;
          original_amount_minor: number;
          outstanding_amount_minor: number;
          payment_status: string;
          snoozed_until?: string | null;
          source: string;
          source_updated_at?: string | null;
          unanswered_followups?: number;
          updated_at?: string;
          version?: number;
          workflow_status?: string;
        };
        Update: {
          created_at?: string;
          currency?: string;
          customer_id?: string;
          due_date?: string;
          external_invoice_id?: string;
          id?: string;
          invoice_number?: string;
          issue_date?: string;
          last_communication_at?: string | null;
          last_followup_at?: string | null;
          last_verified_at?: string | null;
          organization_id?: string;
          original_amount_minor?: number;
          outstanding_amount_minor?: number;
          payment_status?: string;
          snoozed_until?: string | null;
          source?: string;
          source_updated_at?: string | null;
          unanswered_followups?: number;
          updated_at?: string;
          version?: number;
          workflow_status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "invoices_organization_id_customer_id_fkey";
            columns: ["organization_id", "customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["organization_id", "id"];
          },
          {
            foreignKeyName: "invoices_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      organization_memberships: {
        Row: {
          created_at: string;
          organization_id: string;
          role: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          organization_id: string;
          role: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          organization_id?: string;
          role?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "organization_memberships_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      organizations: {
        Row: {
          created_at: string;
          default_currency: string;
          default_language: string;
          id: string;
          name: string;
          timezone: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          default_currency?: string;
          default_language?: string;
          id?: string;
          name: string;
          timezone?: string;
        };
        Update: {
          created_at?: string;
          default_currency?: string;
          default_language?: string;
          id?: string;
          name?: string;
          timezone?: string;
        };
        Relationships: [];
      };
      payment_promises: {
        Row: {
          confirmed_at: string;
          confirmed_by: string;
          ended_at: string | null;
          id: string;
          invoice_id: string;
          organization_id: string;
          promised_amount_minor: number;
          promised_date: string;
          source_communication_id: string | null;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          confirmed_at?: string;
          confirmed_by: string;
          ended_at?: string | null;
          id?: string;
          invoice_id: string;
          organization_id: string;
          promised_amount_minor: number;
          promised_date: string;
          source_communication_id?: string | null;
          status: string;
        };
        Update: {
          confirmed_at?: string;
          confirmed_by?: string;
          ended_at?: string | null;
          id?: string;
          invoice_id?: string;
          organization_id?: string;
          promised_amount_minor?: number;
          promised_date?: string;
          source_communication_id?: string | null;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "payment_promises_organization_id_invoice_id_fkey";
            columns: ["organization_id", "invoice_id"];
            isOneToOne: false;
            referencedRelation: "invoice_register";
            referencedColumns: ["organization_id", "id"];
          },
          {
            foreignKeyName: "payment_promises_organization_id_invoice_id_fkey";
            columns: ["organization_id", "invoice_id"];
            isOneToOne: false;
            referencedRelation: "invoice_workflow";
            referencedColumns: ["organization_id", "id"];
          },
          {
            foreignKeyName: "payment_promises_organization_id_invoice_id_fkey";
            columns: ["organization_id", "invoice_id"];
            isOneToOne: false;
            referencedRelation: "invoice_workflow_facts";
            referencedColumns: ["organization_id", "id"];
          },
          {
            foreignKeyName: "payment_promises_organization_id_invoice_id_fkey";
            columns: ["organization_id", "invoice_id"];
            isOneToOne: false;
            referencedRelation: "invoices";
            referencedColumns: ["organization_id", "id"];
          },
          {
            foreignKeyName: "payment_promises_organization_id_invoice_id_source_communi_fkey";
            columns: [
              "organization_id",
              "invoice_id",
              "source_communication_id",
            ];
            isOneToOne: false;
            referencedRelation: "invoice_communications";
            referencedColumns: [
              "organization_id",
              "invoice_id",
              "communication_id",
            ];
          },
        ];
      };
    };
    Views: {
      communication_reviews: {
        Row: {
          communication_id: string;
          created_at: string;
          decision: Json | null;
          degraded: boolean;
          direction: string;
          invoice_id: string;
          language: string;
          model: string;
          occurred_at: string;
          organization_id: string;
          prompt_version: string;
          provider: string;
          result: Json | null;
          reviewed_at: string | null;
          sanitized_body: string;
          state: string;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "communication_analyses_organization_id_invoice_id_communic_fkey";
            columns: ["organization_id", "invoice_id", "communication_id"];
            isOneToOne: true;
            referencedRelation: "invoice_communications";
            referencedColumns: [
              "organization_id",
              "invoice_id",
              "communication_id",
            ];
          },
        ];
      };
      import_summaries: {
        Row: {
          committed_at: string | null;
          created_at: string;
          created_by: string;
          id: string;
          inserted: number | null;
          organization_id: string;
          refreshed: number | null;
          review: number | null;
          snapshot_at: string;
          source: string;
          total: number | null;
          unchanged: number | null;
          updated: number | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "import_batches_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      invoice_register: {
        Row: {
          company_name: string;
          currency: string;
          customer_id: string;
          days_overdue: number | null;
          due_date: string;
          external_invoice_id: string;
          id: string;
          invoice_number: string;
          issue_date: string;
          last_verified_at: string | null;
          organization_id: string;
          original_minor: string | null;
          outstanding_minor: string | null;
          payment_status: string;
          primary_contact_email: string | null;
          source: string;
          workflow_status: string;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "invoices_organization_id_customer_id_fkey";
            columns: ["organization_id", "customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["organization_id", "id"];
          },
          {
            foreignKeyName: "invoices_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      invoice_workflow: {
        Row: {
          ambiguous_recipient: boolean | null;
          company_name: string;
          currency: string;
          customer_id: string;
          days_overdue: number | null;
          due_date: string;
          external_invoice_id: string;
          id: string;
          invoice_number: string;
          issue_date: string;
          last_communication_at: string | null;
          last_followup_at: string | null;
          last_verified_at: string | null;
          open_items: Json | null;
          organization_id: string;
          original_minor: string | null;
          outstanding_minor: string | null;
          payment_status: string;
          pending_reply: boolean | null;
          primary_contact_email: string | null;
          promised_date: string | null;
          promised_minor: string | null;
          revision: string | null;
          snoozed_until: string | null;
          source: string;
          unanswered_followups: number;
          workflow_status: string;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "invoices_organization_id_customer_id_fkey";
            columns: ["organization_id", "customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["organization_id", "id"];
          },
          {
            foreignKeyName: "invoices_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      invoice_workflow_facts: {
        Row: {
          ambiguous_recipient: boolean | null;
          company_name: string;
          currency: string;
          customer_id: string;
          days_overdue: number | null;
          due_date: string;
          external_invoice_id: string;
          id: string;
          invoice_number: string;
          issue_date: string;
          last_communication_at: string | null;
          last_followup_at: string | null;
          last_verified_at: string | null;
          open_items: Json | null;
          organization_id: string;
          original_minor: string | null;
          outstanding_minor: string | null;
          payment_status: string;
          primary_contact_email: string | null;
          promised_date: string | null;
          promised_minor: string | null;
          revision: string | null;
          snoozed_until: string | null;
          source: string;
          unanswered_followups: number;
          workflow_status: string;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "invoices_organization_id_customer_id_fkey";
            columns: ["organization_id", "customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["organization_id", "id"];
          },
          {
            foreignKeyName: "invoices_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      receivables_by_age: {
        Row: {
          balance_minor: string | null;
          band: number | null;
          currency: string;
          invoice_count: number | null;
          last_verified_at: string | null;
          organization_id: string;
          unverified_count: number | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "invoices_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Functions: {
      aging_band: { Args: { days: number }; Returns: number };
      capture_communication: {
        Args: {
          analysis_model: string;
          analysis_provider: string;
          body: string;
          expected_revision: string;
          invoice: string;
          message: string;
          message_direction: string;
          message_language: string;
          org: string;
          prompt: string;
          sent_at: string;
        };
        Returns: boolean;
      };
      change_invoice_workflow: {
        Args: {
          change: Json;
          expected_revision: string;
          invoice: string;
          org: string;
          request: string;
        };
        Returns: undefined;
      };
      commit_invoice_import: {
        Args: { batch: string; org: string };
        Returns: string;
      };
      create_first_organization: {
        Args: { workspace_name: string };
        Returns: string;
      };
      finish_communication_analysis: {
        Args: {
          extraction: Json;
          fallback: boolean;
          invoice: string;
          message: string;
          model_used: string;
          org: string;
          tokens_in: number;
          tokens_out: number;
        };
        Returns: undefined;
      };
      plan_invoice_import: {
        Args: { batch: string };
        Returns: {
          customer: string;
          disposition: string;
          invoice: string;
          line: number;
          reason: string;
          version: number;
        }[];
      };
      preview_invoice_import: {
        Args: {
          org: string;
          records: Json;
          snapshot_time: string;
          source_name: string;
        };
        Returns: string;
      };
      receivable_age: {
        Args: { as_of: string; due_on: string };
        Returns: number;
      };
      review_communication: {
        Args: {
          choice: Json;
          expected_revision: string;
          invoice: string;
          message: string;
          org: string;
        };
        Returns: undefined;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
