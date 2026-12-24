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
  public: {
    Tables: {
      achievements: {
        Row: {
          code: string
          id: string
          meta: Json
          unlocked_at: string
          user_id: string
        }
        Insert: {
          code: string
          id?: string
          meta?: Json
          unlocked_at?: string
          user_id: string
        }
        Update: {
          code?: string
          id?: string
          meta?: Json
          unlocked_at?: string
          user_id?: string
        }
        Relationships: []
      }
      exercises: {
        Row: {
          category: string
          created_at: string
          default_reps: number
          default_sets: number
          description: string
          difficulty: string
          id: string
          is_static: boolean
          met: number
          name: string
          slug: string
          target_muscles: string[]
          tips: string[]
        }
        Insert: {
          category: string
          created_at?: string
          default_reps?: number
          default_sets?: number
          description: string
          difficulty: string
          id?: string
          is_static?: boolean
          met?: number
          name: string
          slug: string
          target_muscles?: string[]
          tips?: string[]
        }
        Update: {
          category?: string
          created_at?: string
          default_reps?: number
          default_sets?: number
          description?: string
          difficulty?: string
          id?: string
          is_static?: boolean
          met?: number
          name?: string
          slug?: string
          target_muscles?: string[]
          tips?: string[]
        }
        Relationships: []
      }
      health_conditions: {
        Row: {
          condition: Database["public"]["Enums"]["condition_type"]
          created_at: string
          id: string
          notes: string | null
          user_id: string
        }
        Insert: {
          condition: Database["public"]["Enums"]["condition_type"]
          created_at?: string
          id?: string
          notes?: string | null
          user_id: string
        }
        Update: {
          condition?: Database["public"]["Enums"]["condition_type"]
          created_at?: string
          id?: string
          notes?: string | null
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          age: number | null
          avatar_url: string | null
          created_at: string
          display_name: string | null
          fitness_level: Database["public"]["Enums"]["fitness_level"] | null
          height_cm: number | null
          id: string
          onboarded: boolean
          sex: Database["public"]["Enums"]["sex_type"] | null
          updated_at: string
          weight_kg: number | null
        }
        Insert: {
          age?: number | null
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          fitness_level?: Database["public"]["Enums"]["fitness_level"] | null
          height_cm?: number | null
          id: string
          onboarded?: boolean
          sex?: Database["public"]["Enums"]["sex_type"] | null
          updated_at?: string
          weight_kg?: number | null
        }
        Update: {
          age?: number | null
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          fitness_level?: Database["public"]["Enums"]["fitness_level"] | null
          height_cm?: number | null
          id?: string
          onboarded?: boolean
          sex?: Database["public"]["Enums"]["sex_type"] | null
          updated_at?: string
          weight_kg?: number | null
        }
        Relationships: []
      }
      program_days: {
        Row: {
          actual_kcal: number
          completed_at: string | null
          completed_indices: number[]
          day_num: number
          est_kcal: number
          est_minutes: number
          exercises: Json
          id: string
          is_rest: boolean
          program_id: string
        }
        Insert: {
          actual_kcal?: number
          completed_at?: string | null
          completed_indices?: number[]
          day_num: number
          est_kcal?: number
          est_minutes?: number
          exercises?: Json
          id?: string
          is_rest?: boolean
          program_id: string
        }
        Update: {
          actual_kcal?: number
          completed_at?: string | null
          completed_indices?: number[]
          day_num?: number
          est_kcal?: number
          est_minutes?: number
          exercises?: Json
          id?: string
          is_rest?: boolean
          program_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "program_days_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "user_programs"
            referencedColumns: ["id"]
          },
        ]
      }
      rep_events: {
        Row: {
          faults: string[]
          form_score: number
          id: number
          rep_number: number
          session_id: string
          ts: string
          user_id: string
        }
        Insert: {
          faults?: string[]
          form_score: number
          id?: number
          rep_number: number
          session_id: string
          ts?: string
          user_id: string
        }
        Update: {
          faults?: string[]
          form_score?: number
          id?: number
          rep_number?: number
          session_id?: string
          ts?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rep_events_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      sessions: {
        Row: {
          avg_form_score: number
          duration_seconds: number
          ended_at: string | null
          exercise_id: string | null
          id: string
          started_at: string
          status: Database["public"]["Enums"]["session_status"]
          total_calories: number
          total_reps: number
          user_id: string
        }
        Insert: {
          avg_form_score?: number
          duration_seconds?: number
          ended_at?: string | null
          exercise_id?: string | null
          id?: string
          started_at?: string
          status?: Database["public"]["Enums"]["session_status"]
          total_calories?: number
          total_reps?: number
          user_id: string
        }
        Update: {
          avg_form_score?: number
          duration_seconds?: number
          ended_at?: string | null
          exercise_id?: string | null
          id?: string
          started_at?: string
          status?: Database["public"]["Enums"]["session_status"]
          total_calories?: number
          total_reps?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sessions_exercise_id_fkey"
            columns: ["exercise_id"]
            isOneToOne: false
            referencedRelation: "exercises"
            referencedColumns: ["id"]
          },
        ]
      }
      user_programs: {
        Row: {
          active: boolean
          condition_slug: string | null
          created_at: string
          goal: string | null
          id: string
          kind: string
          minutes_per_day: number
          start_date: string
          user_id: string
        }
        Insert: {
          active?: boolean
          condition_slug?: string | null
          created_at?: string
          goal?: string | null
          id?: string
          kind: string
          minutes_per_day: number
          start_date?: string
          user_id: string
        }
        Update: {
          active?: boolean
          condition_slug?: string | null
          created_at?: string
          goal?: string | null
          id?: string
          kind?: string
          minutes_per_day?: number
          start_date?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_settings: {
        Row: {
          camera_facing: string
          units: string
          updated_at: string
          user_id: string
          voice_enabled: boolean
          voice_rate: number
        }
        Insert: {
          camera_facing?: string
          units?: string
          updated_at?: string
          user_id: string
          voice_enabled?: boolean
          voice_rate?: number
        }
        Update: {
          camera_facing?: string
          units?: string
          updated_at?: string
          user_id?: string
          voice_enabled?: boolean
          voice_rate?: number
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "user"
      condition_type:
        | "knee"
        | "back"
        | "shoulder"
        | "hypertension"
        | "pregnancy"
        | "none"
      fitness_level: "beginner" | "intermediate" | "advanced"
      session_status: "active" | "completed" | "abandoned"
      sex_type: "male" | "female" | "other" | "prefer_not_to_say"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      app_role: ["admin", "user"],
      condition_type: [
        "knee",
        "back",
        "shoulder",
        "hypertension",
        "pregnancy",
        "none",
      ],
      fitness_level: ["beginner", "intermediate", "advanced"],
      session_status: ["active", "completed", "abandoned"],
      sex_type: ["male", "female", "other", "prefer_not_to_say"],
    },
  },
} as const
