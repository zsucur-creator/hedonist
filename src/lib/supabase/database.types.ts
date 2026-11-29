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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      ai_conversations: {
        Row: {
          context_id: string | null
          context_type: Database["public"]["Enums"]["entity_type"] | null
          created_at: string
          id: string
          title: string | null
          user_id: string
        }
        Insert: {
          context_id?: string | null
          context_type?: Database["public"]["Enums"]["entity_type"] | null
          created_at?: string
          id?: string
          title?: string | null
          user_id?: string
        }
        Update: {
          context_id?: string | null
          context_type?: Database["public"]["Enums"]["entity_type"] | null
          created_at?: string
          id?: string
          title?: string | null
          user_id?: string
        }
        Relationships: []
      }
      ai_messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          id: string
          provenance: Json
          role: Database["public"]["Enums"]["ai_role"]
          user_id: string
        }
        Insert: {
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          provenance?: Json
          role: Database["public"]["Enums"]["ai_role"]
          user_id?: string
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          provenance?: Json
          role?: Database["public"]["Enums"]["ai_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_messages_conversation_id_user_id_fkey"
            columns: ["conversation_id", "user_id"]
            isOneToOne: false
            referencedRelation: "ai_conversations"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      ai_usage: {
        Row: {
          cost_usd_estimate: number
          created_at: string
          feature: string
          id: string
          input_tokens: number
          model: string
          output_tokens: number
          user_id: string
        }
        Insert: {
          cost_usd_estimate?: number
          created_at?: string
          feature: string
          id?: string
          input_tokens?: number
          model: string
          output_tokens?: number
          user_id: string
        }
        Update: {
          cost_usd_estimate?: number
          created_at?: string
          feature?: string
          id?: string
          input_tokens?: number
          model?: string
          output_tokens?: number
          user_id?: string
        }
        Relationships: []
      }
      app_config: {
        Row: {
          id: boolean
          owner_email: string
        }
        Insert: {
          id?: boolean
          owner_email: string
        }
        Update: {
          id?: boolean
          owner_email?: string
        }
        Relationships: []
      }
      cooking_sessions: {
        Row: {
          completed_step_ids: string[]
          created_at: string
          current_step_id: string | null
          finished_at: string | null
          id: string
          is_sample: boolean
          issues: string | null
          mise_en_place: Json
          rating: number | null
          recipe_id: string
          servings: number
          started_at: string | null
          status: Database["public"]["Enums"]["cooking_status"]
          target_serve_at: string | null
          taste_notes: string | null
          texture_notes: string | null
          timers: Json
          updated_at: string
          user_id: string
          version_id: string
        }
        Insert: {
          completed_step_ids?: string[]
          created_at?: string
          current_step_id?: string | null
          finished_at?: string | null
          id?: string
          is_sample?: boolean
          issues?: string | null
          mise_en_place?: Json
          rating?: number | null
          recipe_id: string
          servings: number
          started_at?: string | null
          status?: Database["public"]["Enums"]["cooking_status"]
          target_serve_at?: string | null
          taste_notes?: string | null
          texture_notes?: string | null
          timers?: Json
          updated_at?: string
          user_id?: string
          version_id: string
        }
        Update: {
          completed_step_ids?: string[]
          created_at?: string
          current_step_id?: string | null
          finished_at?: string | null
          id?: string
          is_sample?: boolean
          issues?: string | null
          mise_en_place?: Json
          rating?: number | null
          recipe_id?: string
          servings?: number
          started_at?: string | null
          status?: Database["public"]["Enums"]["cooking_status"]
          target_serve_at?: string | null
          taste_notes?: string | null
          texture_notes?: string | null
          timers?: Json
          updated_at?: string
          user_id?: string
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cooking_sessions_recipe_id_user_id_fkey"
            columns: ["recipe_id", "user_id"]
            isOneToOne: false
            referencedRelation: "recipes"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "cooking_sessions_version_id_user_id_fkey"
            columns: ["version_id", "user_id"]
            isOneToOne: false
            referencedRelation: "recipe_versions"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      entity_links: {
        Row: {
          created_at: string
          from_id: string
          from_type: Database["public"]["Enums"]["entity_type"]
          id: string
          is_sample: boolean
          note: string | null
          relation: string
          to_id: string
          to_type: Database["public"]["Enums"]["entity_type"]
          user_id: string
        }
        Insert: {
          created_at?: string
          from_id: string
          from_type: Database["public"]["Enums"]["entity_type"]
          id?: string
          is_sample?: boolean
          note?: string | null
          relation?: string
          to_id: string
          to_type: Database["public"]["Enums"]["entity_type"]
          user_id?: string
        }
        Update: {
          created_at?: string
          from_id?: string
          from_type?: Database["public"]["Enums"]["entity_type"]
          id?: string
          is_sample?: boolean
          note?: string | null
          relation?: string
          to_id?: string
          to_type?: Database["public"]["Enums"]["entity_type"]
          user_id?: string
        }
        Relationships: []
      }
      inspirations: {
        Row: {
          body: string | null
          created_at: string
          id: string
          is_sample: boolean
          kind: Database["public"]["Enums"]["inspiration_kind"]
          source_label: string | null
          source_url: string | null
          tags: string[]
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          is_sample?: boolean
          kind?: Database["public"]["Enums"]["inspiration_kind"]
          source_label?: string | null
          source_url?: string | null
          tags?: string[]
          title: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          is_sample?: boolean
          kind?: Database["public"]["Enums"]["inspiration_kind"]
          source_label?: string | null
          source_url?: string | null
          tags?: string[]
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      kitchen_equipment: {
        Row: {
          category: string | null
          created_at: string
          id: string
          name: string
          notes: string | null
          quantity: number
          user_id: string
        }
        Insert: {
          category?: string | null
          created_at?: string
          id?: string
          name: string
          notes?: string | null
          quantity?: number
          user_id?: string
        }
        Update: {
          category?: string | null
          created_at?: string
          id?: string
          name?: string
          notes?: string | null
          quantity?: number
          user_id?: string
        }
        Relationships: []
      }
      media: {
        Row: {
          caption: string | null
          created_at: string
          entity: Database["public"]["Enums"]["entity_type"]
          entity_id: string
          id: string
          position: number
          role: string
          storage_path: string
          user_id: string
        }
        Insert: {
          caption?: string | null
          created_at?: string
          entity: Database["public"]["Enums"]["entity_type"]
          entity_id: string
          id?: string
          position?: number
          role?: string
          storage_path: string
          user_id?: string
        }
        Update: {
          caption?: string | null
          created_at?: string
          entity?: Database["public"]["Enums"]["entity_type"]
          entity_id?: string
          id?: string
          position?: number
          role?: string
          storage_path?: string
          user_id?: string
        }
        Relationships: []
      }
      menu_courses: {
        Row: {
          beverage: string | null
          id: string
          menu_id: string
          notes: string | null
          position: number
          recipe_id: string | null
          serve_offset_minutes: number | null
          title: string
          user_id: string
          version_id: string | null
        }
        Insert: {
          beverage?: string | null
          id?: string
          menu_id: string
          notes?: string | null
          position?: number
          recipe_id?: string | null
          serve_offset_minutes?: number | null
          title: string
          user_id?: string
          version_id?: string | null
        }
        Update: {
          beverage?: string | null
          id?: string
          menu_id?: string
          notes?: string | null
          position?: number
          recipe_id?: string | null
          serve_offset_minutes?: number | null
          title?: string
          user_id?: string
          version_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "menu_courses_menu_id_user_id_fkey"
            columns: ["menu_id", "user_id"]
            isOneToOne: false
            referencedRelation: "menus"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "menu_courses_recipe_id_user_id_fkey"
            columns: ["recipe_id", "user_id"]
            isOneToOne: false
            referencedRelation: "recipes"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "menu_courses_version_id_user_id_fkey"
            columns: ["version_id", "user_id"]
            isOneToOne: false
            referencedRelation: "recipe_versions"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      menus: {
        Row: {
          created_at: string
          drinks_notes: string | null
          event_at: string | null
          guests: number
          id: string
          is_sample: boolean
          notes: string | null
          occasion: string | null
          season: string | null
          status: Database["public"]["Enums"]["menu_status"]
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          drinks_notes?: string | null
          event_at?: string | null
          guests?: number
          id?: string
          is_sample?: boolean
          notes?: string | null
          occasion?: string | null
          season?: string | null
          status?: Database["public"]["Enums"]["menu_status"]
          title: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          drinks_notes?: string | null
          event_at?: string | null
          guests?: number
          id?: string
          is_sample?: boolean
          notes?: string | null
          occasion?: string | null
          season?: string | null
          status?: Database["public"]["Enums"]["menu_status"]
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          ai_monthly_budget_chf: number
          created_at: string
          currency: string
          decided_at: string | null
          decided_by: string | null
          display_name: string | null
          email: string | null
          id: string
          locale: string
          role: Database["public"]["Enums"]["app_role"]
          status: Database["public"]["Enums"]["access_status"]
          terms_accepted_at: string | null
          terms_version: string | null
          timezone: string
          updated_at: string
        }
        Insert: {
          ai_monthly_budget_chf?: number
          created_at?: string
          currency?: string
          decided_at?: string | null
          decided_by?: string | null
          display_name?: string | null
          email?: string | null
          id: string
          locale?: string
          role?: Database["public"]["Enums"]["app_role"]
          status?: Database["public"]["Enums"]["access_status"]
          terms_accepted_at?: string | null
          terms_version?: string | null
          timezone?: string
          updated_at?: string
        }
        Update: {
          ai_monthly_budget_chf?: number
          created_at?: string
          currency?: string
          decided_at?: string | null
          decided_by?: string | null
          display_name?: string | null
          email?: string | null
          id?: string
          locale?: string
          role?: Database["public"]["Enums"]["app_role"]
          status?: Database["public"]["Enums"]["access_status"]
          terms_accepted_at?: string | null
          terms_version?: string | null
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
      recipe_components: {
        Row: {
          cook_minutes: number | null
          id: string
          kind: Database["public"]["Enums"]["component_kind"]
          name: string
          notes: string | null
          position: number
          prep_minutes: number | null
          rest_minutes: number | null
          user_id: string
          version_id: string
        }
        Insert: {
          cook_minutes?: number | null
          id?: string
          kind?: Database["public"]["Enums"]["component_kind"]
          name: string
          notes?: string | null
          position?: number
          prep_minutes?: number | null
          rest_minutes?: number | null
          user_id?: string
          version_id: string
        }
        Update: {
          cook_minutes?: number | null
          id?: string
          kind?: Database["public"]["Enums"]["component_kind"]
          name?: string
          notes?: string | null
          position?: number
          prep_minutes?: number | null
          rest_minutes?: number | null
          user_id?: string
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recipe_components_version_id_user_id_fkey"
            columns: ["version_id", "user_id"]
            isOneToOne: false
            referencedRelation: "recipe_versions"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      recipe_ingredients: {
        Row: {
          alternatives: Json
          component_id: string
          id: string
          is_optional: boolean
          name: string
          original_text: string | null
          position: number
          preparation: string | null
          quantity: number | null
          quantity_max: number | null
          scalable: boolean
          unit: string | null
          user_id: string
        }
        Insert: {
          alternatives?: Json
          component_id: string
          id?: string
          is_optional?: boolean
          name: string
          original_text?: string | null
          position?: number
          preparation?: string | null
          quantity?: number | null
          quantity_max?: number | null
          scalable?: boolean
          unit?: string | null
          user_id?: string
        }
        Update: {
          alternatives?: Json
          component_id?: string
          id?: string
          is_optional?: boolean
          name?: string
          original_text?: string | null
          position?: number
          preparation?: string | null
          quantity?: number | null
          quantity_max?: number | null
          scalable?: boolean
          unit?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recipe_ingredients_component_id_user_id_fkey"
            columns: ["component_id", "user_id"]
            isOneToOne: false
            referencedRelation: "recipe_components"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      recipe_steps: {
        Row: {
          chef_note: string | null
          common_mistakes: string | null
          component_id: string
          critical_control_points: string | null
          depends_on: string[]
          description: string | null
          duration_minutes: number | null
          equipment: string[]
          fixes: string | null
          heat_level: Database["public"]["Enums"]["heat_level"] | null
          id: string
          is_passive: boolean
          position: number
          quality_markers: string | null
          technique: string | null
          temperature_c: number | null
          timer_seconds: number | null
          title: string
          user_id: string
        }
        Insert: {
          chef_note?: string | null
          common_mistakes?: string | null
          component_id: string
          critical_control_points?: string | null
          depends_on?: string[]
          description?: string | null
          duration_minutes?: number | null
          equipment?: string[]
          fixes?: string | null
          heat_level?: Database["public"]["Enums"]["heat_level"] | null
          id?: string
          is_passive?: boolean
          position?: number
          quality_markers?: string | null
          technique?: string | null
          temperature_c?: number | null
          timer_seconds?: number | null
          title: string
          user_id?: string
        }
        Update: {
          chef_note?: string | null
          common_mistakes?: string | null
          component_id?: string
          critical_control_points?: string | null
          depends_on?: string[]
          description?: string | null
          duration_minutes?: number | null
          equipment?: string[]
          fixes?: string | null
          heat_level?: Database["public"]["Enums"]["heat_level"] | null
          id?: string
          is_passive?: boolean
          position?: number
          quality_markers?: string | null
          technique?: string | null
          temperature_c?: number | null
          timer_seconds?: number | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recipe_steps_component_id_user_id_fkey"
            columns: ["component_id", "user_id"]
            isOneToOne: false
            referencedRelation: "recipe_components"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      recipe_versions: {
        Row: {
          change_summary: string | null
          cook_minutes: number | null
          created_at: string
          freezing: string | null
          id: string
          label: string | null
          make_ahead: string | null
          origin: Database["public"]["Enums"]["version_origin"]
          parent_version_id: string | null
          plating: string | null
          prep_minutes: number | null
          rating: number | null
          recipe_id: string
          rest_minutes: number | null
          servings: number
          state: Database["public"]["Enums"]["version_state"]
          stock_batch: Json | null
          storage: string | null
          test_notes: string | null
          tips: string | null
          total_time_text: string | null
          user_id: string
          version_number: number
          wine_pairing: string | null
        }
        Insert: {
          change_summary?: string | null
          cook_minutes?: number | null
          created_at?: string
          freezing?: string | null
          id?: string
          label?: string | null
          make_ahead?: string | null
          origin?: Database["public"]["Enums"]["version_origin"]
          parent_version_id?: string | null
          plating?: string | null
          prep_minutes?: number | null
          rating?: number | null
          recipe_id: string
          rest_minutes?: number | null
          servings?: number
          state?: Database["public"]["Enums"]["version_state"]
          stock_batch?: Json | null
          storage?: string | null
          test_notes?: string | null
          tips?: string | null
          total_time_text?: string | null
          user_id?: string
          version_number: number
          wine_pairing?: string | null
        }
        Update: {
          change_summary?: string | null
          cook_minutes?: number | null
          created_at?: string
          freezing?: string | null
          id?: string
          label?: string | null
          make_ahead?: string | null
          origin?: Database["public"]["Enums"]["version_origin"]
          parent_version_id?: string | null
          plating?: string | null
          prep_minutes?: number | null
          rating?: number | null
          recipe_id?: string
          rest_minutes?: number | null
          servings?: number
          state?: Database["public"]["Enums"]["version_state"]
          stock_batch?: Json | null
          storage?: string | null
          test_notes?: string | null
          tips?: string | null
          total_time_text?: string | null
          user_id?: string
          version_number?: number
          wine_pairing?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "recipe_versions_parent_version_id_fkey"
            columns: ["parent_version_id"]
            isOneToOne: false
            referencedRelation: "recipe_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipe_versions_recipe_id_user_id_fkey"
            columns: ["recipe_id", "user_id"]
            isOneToOne: false
            referencedRelation: "recipes"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      recipe_wines: {
        Row: {
          note: string | null
          recipe_id: string
          user_id: string
          wine_id: string
        }
        Insert: {
          note?: string | null
          recipe_id: string
          user_id?: string
          wine_id: string
        }
        Update: {
          note?: string | null
          recipe_id?: string
          user_id?: string
          wine_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recipe_wines_recipe_id_user_id_fkey"
            columns: ["recipe_id", "user_id"]
            isOneToOne: false
            referencedRelation: "recipes"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "recipe_wines_wine_id_user_id_fkey"
            columns: ["wine_id", "user_id"]
            isOneToOne: false
            referencedRelation: "wines"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      recipes: {
        Row: {
          archived_at: string | null
          category: string | null
          collections: string[]
          cover_media_id: string | null
          created_at: string
          cuisine: string | null
          current_version_id: string | null
          description: string | null
          difficulty: number | null
          id: string
          inspiration_note: string | null
          is_favorite: boolean
          is_reconstruction: boolean
          is_sample: boolean
          memories: string | null
          memory_date: string | null
          open_fields: string[]
          original_pages: Json | null
          original_title: string | null
          personal_notes: string | null
          personal_rating: number | null
          place: string | null
          reconstruction_note: string | null
          restaurant_name: string | null
          search: unknown
          servings_label: string | null
          servings_unit: Database["public"]["Enums"]["servings_unit"]
          source: string | null
          sources: string[]
          status: Database["public"]["Enums"]["recipe_status"]
          subcategory: string | null
          tags: string[]
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          archived_at?: string | null
          category?: string | null
          collections?: string[]
          cover_media_id?: string | null
          created_at?: string
          cuisine?: string | null
          current_version_id?: string | null
          description?: string | null
          difficulty?: number | null
          id?: string
          inspiration_note?: string | null
          is_favorite?: boolean
          is_reconstruction?: boolean
          is_sample?: boolean
          memories?: string | null
          memory_date?: string | null
          open_fields?: string[]
          original_pages?: Json | null
          original_title?: string | null
          personal_notes?: string | null
          personal_rating?: number | null
          place?: string | null
          reconstruction_note?: string | null
          restaurant_name?: string | null
          search?: unknown
          servings_label?: string | null
          servings_unit?: Database["public"]["Enums"]["servings_unit"]
          source?: string | null
          sources?: string[]
          status?: Database["public"]["Enums"]["recipe_status"]
          subcategory?: string | null
          tags?: string[]
          title: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          archived_at?: string | null
          category?: string | null
          collections?: string[]
          cover_media_id?: string | null
          created_at?: string
          cuisine?: string | null
          current_version_id?: string | null
          description?: string | null
          difficulty?: number | null
          id?: string
          inspiration_note?: string | null
          is_favorite?: boolean
          is_reconstruction?: boolean
          is_sample?: boolean
          memories?: string | null
          memory_date?: string | null
          open_fields?: string[]
          original_pages?: Json | null
          original_title?: string | null
          personal_notes?: string | null
          personal_rating?: number | null
          place?: string | null
          reconstruction_note?: string | null
          restaurant_name?: string | null
          search?: unknown
          servings_label?: string | null
          servings_unit?: Database["public"]["Enums"]["servings_unit"]
          source?: string | null
          sources?: string[]
          status?: Database["public"]["Enums"]["recipe_status"]
          subcategory?: string | null
          tags?: string[]
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recipes_cover_media_id_fkey"
            columns: ["cover_media_id"]
            isOneToOne: false
            referencedRelation: "media"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipes_current_version_fk"
            columns: ["current_version_id", "user_id"]
            isOneToOne: false
            referencedRelation: "recipe_versions"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      restaurant_awards: {
        Row: {
          award: string
          guide: Database["public"]["Enums"]["award_guide"]
          id: string
          note: string | null
          restaurant_id: string
          source_url: string | null
          user_id: string
          verified_on: string | null
          year: number | null
        }
        Insert: {
          award: string
          guide: Database["public"]["Enums"]["award_guide"]
          id?: string
          note?: string | null
          restaurant_id: string
          source_url?: string | null
          user_id?: string
          verified_on?: string | null
          year?: number | null
        }
        Update: {
          award?: string
          guide?: Database["public"]["Enums"]["award_guide"]
          id?: string
          note?: string | null
          restaurant_id?: string
          source_url?: string | null
          user_id?: string
          verified_on?: string | null
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_awards_restaurant_id_user_id_fkey"
            columns: ["restaurant_id", "user_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      restaurant_visits: {
        Row: {
          companions: string | null
          created_at: string
          drinks: string | null
          id: string
          impressions: string | null
          is_sample: boolean
          menu_name: string | null
          occasion: string | null
          restaurant_id: string
          spend_chf: number | null
          user_id: string
          visited_on: string
          wine_pairing: boolean
        }
        Insert: {
          companions?: string | null
          created_at?: string
          drinks?: string | null
          id?: string
          impressions?: string | null
          is_sample?: boolean
          menu_name?: string | null
          occasion?: string | null
          restaurant_id: string
          spend_chf?: number | null
          user_id?: string
          visited_on: string
          wine_pairing?: boolean
        }
        Update: {
          companions?: string | null
          created_at?: string
          drinks?: string | null
          id?: string
          impressions?: string | null
          is_sample?: boolean
          menu_name?: string | null
          occasion?: string | null
          restaurant_id?: string
          spend_chf?: number | null
          user_id?: string
          visited_on?: string
          wine_pairing?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_visits_restaurant_id_user_id_fkey"
            columns: ["restaurant_id", "user_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      restaurants: {
        Row: {
          address: string | null
          chef: string | null
          city: string | null
          country_code: string | null
          created_at: string
          cuisine: string | null
          email: string | null
          id: string
          info_checked_on: string | null
          info_source: string | null
          is_favorite: boolean
          is_sample: boolean
          latitude: number | null
          longitude: number | null
          name: string
          notes: string | null
          phone: string | null
          postal_code: string | null
          price_level: number | null
          region: string | null
          reservation_url: string | null
          status: Database["public"]["Enums"]["restaurant_status"]
          tags: string[]
          updated_at: string
          user_id: string
          website: string | null
        }
        Insert: {
          address?: string | null
          chef?: string | null
          city?: string | null
          country_code?: string | null
          created_at?: string
          cuisine?: string | null
          email?: string | null
          id?: string
          info_checked_on?: string | null
          info_source?: string | null
          is_favorite?: boolean
          is_sample?: boolean
          latitude?: number | null
          longitude?: number | null
          name: string
          notes?: string | null
          phone?: string | null
          postal_code?: string | null
          price_level?: number | null
          region?: string | null
          reservation_url?: string | null
          status?: Database["public"]["Enums"]["restaurant_status"]
          tags?: string[]
          updated_at?: string
          user_id?: string
          website?: string | null
        }
        Update: {
          address?: string | null
          chef?: string | null
          city?: string | null
          country_code?: string | null
          created_at?: string
          cuisine?: string | null
          email?: string | null
          id?: string
          info_checked_on?: string | null
          info_source?: string | null
          is_favorite?: boolean
          is_sample?: boolean
          latitude?: number | null
          longitude?: number | null
          name?: string
          notes?: string | null
          phone?: string | null
          postal_code?: string | null
          price_level?: number | null
          region?: string | null
          reservation_url?: string | null
          status?: Database["public"]["Enums"]["restaurant_status"]
          tags?: string[]
          updated_at?: string
          user_id?: string
          website?: string | null
        }
        Relationships: []
      }
      shopping_items: {
        Row: {
          checked: boolean
          created_at: string
          id: string
          name: string
          note: string | null
          position: number
          quantity: number | null
          sources: Json
          unit: string | null
          user_id: string
        }
        Insert: {
          checked?: boolean
          created_at?: string
          id?: string
          name: string
          note?: string | null
          position?: number
          quantity?: number | null
          sources?: Json
          unit?: string | null
          user_id?: string
        }
        Update: {
          checked?: boolean
          created_at?: string
          id?: string
          name?: string
          note?: string | null
          position?: number
          quantity?: number | null
          sources?: Json
          unit?: string | null
          user_id?: string
        }
        Relationships: []
      }
      step_ingredients: {
        Row: {
          ingredient_id: string
          quantity_override: number | null
          step_id: string
          user_id: string
        }
        Insert: {
          ingredient_id: string
          quantity_override?: number | null
          step_id: string
          user_id?: string
        }
        Update: {
          ingredient_id?: string
          quantity_override?: number | null
          step_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "step_ingredients_ingredient_id_user_id_fkey"
            columns: ["ingredient_id", "user_id"]
            isOneToOne: false
            referencedRelation: "recipe_ingredients"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "step_ingredients_step_id_user_id_fkey"
            columns: ["step_id", "user_id"]
            isOneToOne: false
            referencedRelation: "recipe_steps"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      stock_items: {
        Row: {
          consumed_at: string | null
          created_at: string
          frozen_on: string | null
          id: string
          location: string
          name: string
          notes: string | null
          portions: number | null
          quantity: number | null
          recipe_id: string | null
          unit: string | null
          use_by: string | null
          user_id: string
          vacuum: boolean
        }
        Insert: {
          consumed_at?: string | null
          created_at?: string
          frozen_on?: string | null
          id?: string
          location?: string
          name: string
          notes?: string | null
          portions?: number | null
          quantity?: number | null
          recipe_id?: string | null
          unit?: string | null
          use_by?: string | null
          user_id?: string
          vacuum?: boolean
        }
        Update: {
          consumed_at?: string | null
          created_at?: string
          frozen_on?: string | null
          id?: string
          location?: string
          name?: string
          notes?: string | null
          portions?: number | null
          quantity?: number | null
          recipe_id?: string | null
          unit?: string | null
          use_by?: string | null
          user_id?: string
          vacuum?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "stock_items_recipe_id_user_id_fkey"
            columns: ["recipe_id", "user_id"]
            isOneToOne: false
            referencedRelation: "recipes"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      visit_courses: {
        Row: {
          description: string | null
          id: string
          name: string
          notes: string | null
          position: number
          rating: number | null
          user_id: string
          visit_id: string
        }
        Insert: {
          description?: string | null
          id?: string
          name: string
          notes?: string | null
          position?: number
          rating?: number | null
          user_id?: string
          visit_id: string
        }
        Update: {
          description?: string | null
          id?: string
          name?: string
          notes?: string | null
          position?: number
          rating?: number | null
          user_id?: string
          visit_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "visit_courses_visit_id_user_id_fkey"
            columns: ["visit_id", "user_id"]
            isOneToOne: false
            referencedRelation: "restaurant_visits"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      visit_ratings: {
        Row: {
          ambience: number | null
          craftsmanship: number | null
          creativity: number | null
          overall: number | null
          presentation: number | null
          product_quality: number | null
          service: number | null
          taste: number | null
          user_id: string
          value: number | null
          visit_id: string
        }
        Insert: {
          ambience?: number | null
          craftsmanship?: number | null
          creativity?: number | null
          overall?: number | null
          presentation?: number | null
          product_quality?: number | null
          service?: number | null
          taste?: number | null
          user_id?: string
          value?: number | null
          visit_id: string
        }
        Update: {
          ambience?: number | null
          craftsmanship?: number | null
          creativity?: number | null
          overall?: number | null
          presentation?: number | null
          product_quality?: number | null
          service?: number | null
          taste?: number | null
          user_id?: string
          value?: number | null
          visit_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "visit_ratings_visit_id_user_id_fkey"
            columns: ["visit_id", "user_id"]
            isOneToOne: false
            referencedRelation: "restaurant_visits"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      wine_tastings: {
        Row: {
          created_at: string
          dish: string | null
          id: string
          memory: string | null
          personal_rating: number | null
          place: string | null
          recipe_id: string | null
          restaurant_id: string | null
          tasted_on: string | null
          tasting_notes: string | null
          user_id: string
          wine_id: string
        }
        Insert: {
          created_at?: string
          dish?: string | null
          id?: string
          memory?: string | null
          personal_rating?: number | null
          place?: string | null
          recipe_id?: string | null
          restaurant_id?: string | null
          tasted_on?: string | null
          tasting_notes?: string | null
          user_id?: string
          wine_id: string
        }
        Update: {
          created_at?: string
          dish?: string | null
          id?: string
          memory?: string | null
          personal_rating?: number | null
          place?: string | null
          recipe_id?: string | null
          restaurant_id?: string | null
          tasted_on?: string | null
          tasting_notes?: string | null
          user_id?: string
          wine_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wine_tastings_recipe_id_user_id_fkey"
            columns: ["recipe_id", "user_id"]
            isOneToOne: false
            referencedRelation: "recipes"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "wine_tastings_restaurant_id_user_id_fkey"
            columns: ["restaurant_id", "user_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "wine_tastings_wine_id_user_id_fkey"
            columns: ["wine_id", "user_id"]
            isOneToOne: false
            referencedRelation: "wines"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      wines: {
        Row: {
          appellation: string | null
          bottles: number | null
          country: string | null
          created_at: string
          currency: string | null
          drink_from: number | null
          drink_until: number | null
          external_ratings: Json
          grapes: string[]
          id: string
          label_media_id: string | null
          memory: string | null
          name: string
          notes: string | null
          personal_rating: number | null
          price: number | null
          producer: string | null
          region: string | null
          research: Json | null
          status: Database["public"]["Enums"]["wine_status"]
          style: string | null
          updated_at: string
          user_id: string
          vintage: number | null
        }
        Insert: {
          appellation?: string | null
          bottles?: number | null
          country?: string | null
          created_at?: string
          currency?: string | null
          drink_from?: number | null
          drink_until?: number | null
          external_ratings?: Json
          grapes?: string[]
          id?: string
          label_media_id?: string | null
          memory?: string | null
          name: string
          notes?: string | null
          personal_rating?: number | null
          price?: number | null
          producer?: string | null
          region?: string | null
          research?: Json | null
          status?: Database["public"]["Enums"]["wine_status"]
          style?: string | null
          updated_at?: string
          user_id?: string
          vintage?: number | null
        }
        Update: {
          appellation?: string | null
          bottles?: number | null
          country?: string | null
          created_at?: string
          currency?: string | null
          drink_from?: number | null
          drink_until?: number | null
          external_ratings?: Json
          grapes?: string[]
          id?: string
          label_media_id?: string | null
          memory?: string | null
          name?: string
          notes?: string | null
          personal_rating?: number | null
          price?: number | null
          producer?: string | null
          region?: string | null
          research?: Json | null
          status?: Database["public"]["Enums"]["wine_status"]
          style?: string | null
          updated_at?: string
          user_id?: string
          vintage?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "wines_label_media_id_fkey"
            columns: ["label_media_id"]
            isOneToOne: false
            referencedRelation: "media"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      ai_usage_current_month: {
        Row: {
          cost_usd_estimate: number | null
          input_tokens: number | null
          output_tokens: number | null
          user_id: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      is_admin: { Args: never; Returns: boolean }
      is_approved: { Args: never; Returns: boolean }
      list_access_requests: {
        Args: never
        Returns: {
          created_at: string
          decided_at: string
          email: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          status: Database["public"]["Enums"]["access_status"]
          terms_accepted_at: string
          terms_version: string
        }[]
      }
      set_access_status: {
        Args: {
          new_status: Database["public"]["Enums"]["access_status"]
          target: string
        }
        Returns: undefined
      }
    }
    Enums: {
      access_status: "pending" | "approved" | "rejected"
      ai_role: "user" | "assistant" | "system"
      app_role: "member" | "admin"
      award_guide: "michelin" | "gaultmillau" | "other"
      component_kind:
        | "main"
        | "sauce"
        | "puree"
        | "vegetable"
        | "garnish"
        | "crunch"
        | "oil_emulsion"
        | "other"
      cooking_status:
        | "planning"
        | "mise_en_place"
        | "cooking"
        | "paused"
        | "finished"
        | "abandoned"
      entity_type:
        | "recipe"
        | "recipe_version"
        | "restaurant"
        | "visit"
        | "visit_course"
        | "inspiration"
        | "menu"
        | "wine"
      heat_level:
        | "none"
        | "low"
        | "medium_low"
        | "medium"
        | "medium_high"
        | "high"
      inspiration_kind:
        | "dish"
        | "restaurant_dish"
        | "photo"
        | "flavor_pairing"
        | "technique"
        | "plating"
        | "ingredient"
        | "texture"
        | "sauce"
        | "fermentation"
        | "article"
        | "book"
        | "video"
        | "idea"
      menu_status: "draft" | "planned" | "done"
      recipe_status: "idea" | "development" | "tested" | "final"
      restaurant_status:
        | "discovered"
        | "wishlist"
        | "visit_planned"
        | "reserved"
        | "visited"
        | "favorite"
        | "revisit"
      servings_unit: "persons" | "pieces"
      version_origin:
        | "manual"
        | "ai_proposal"
        | "import"
        | "cooking_feedback"
        | "duplicate"
      version_state: "draft" | "proposal" | "active" | "superseded" | "rejected"
      wine_status: "drunk" | "cellar" | "wishlist"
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
      access_status: ["pending", "approved", "rejected"],
      ai_role: ["user", "assistant", "system"],
      app_role: ["member", "admin"],
      award_guide: ["michelin", "gaultmillau", "other"],
      component_kind: [
        "main",
        "sauce",
        "puree",
        "vegetable",
        "garnish",
        "crunch",
        "oil_emulsion",
        "other",
      ],
      cooking_status: [
        "planning",
        "mise_en_place",
        "cooking",
        "paused",
        "finished",
        "abandoned",
      ],
      entity_type: [
        "recipe",
        "recipe_version",
        "restaurant",
        "visit",
        "visit_course",
        "inspiration",
        "menu",
        "wine",
      ],
      heat_level: [
        "none",
        "low",
        "medium_low",
        "medium",
        "medium_high",
        "high",
      ],
      inspiration_kind: [
        "dish",
        "restaurant_dish",
        "photo",
        "flavor_pairing",
        "technique",
        "plating",
        "ingredient",
        "texture",
        "sauce",
        "fermentation",
        "article",
        "book",
        "video",
        "idea",
      ],
      menu_status: ["draft", "planned", "done"],
      recipe_status: ["idea", "development", "tested", "final"],
      restaurant_status: [
        "discovered",
        "wishlist",
        "visit_planned",
        "reserved",
        "visited",
        "favorite",
        "revisit",
      ],
      servings_unit: ["persons", "pieces"],
      version_origin: [
        "manual",
        "ai_proposal",
        "import",
        "cooking_feedback",
        "duplicate",
      ],
      version_state: ["draft", "proposal", "active", "superseded", "rejected"],
      wine_status: ["drunk", "cellar", "wishlist"],
    },
  },
} as const

