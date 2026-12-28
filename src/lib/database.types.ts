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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      athlete_race_scores: {
        Row: {
          athlete_id: number
          base: number
          bonus: number
          breakdown: Json
          computed_at: string
          malus: number
          race_id: number
          total: number
        }
        Insert: {
          athlete_id: number
          base?: number
          bonus?: number
          breakdown?: Json
          computed_at?: string
          malus?: number
          race_id: number
          total?: number
        }
        Update: {
          athlete_id?: number
          base?: number
          bonus?: number
          breakdown?: Json
          computed_at?: string
          malus?: number
          race_id?: number
          total?: number
        }
        Relationships: [
          {
            foreignKeyName: "athlete_race_scores_athlete_id_fkey"
            columns: ["athlete_id"]
            isOneToOne: false
            referencedRelation: "athletes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "athlete_race_scores_race_id_fkey"
            columns: ["race_id"]
            isOneToOne: false
            referencedRelation: "races"
            referencedColumns: ["id"]
          },
        ]
      }
      athletes: {
        Row: {
          birth_date: string | null
          bio_updated_at: string | null
          crystal_globes: number | null
          height_cm: number | null
          owg_medals: number[] | null
          skis: string | null
          wc_best_rank: number | null
          wc_first_season: number | null
          wc_podiums: number | null
          wc_wins: number | null
          wsc_medals: number[] | null
          active: boolean
          disciplines: string[]
          first_name: string
          fis_code: string | null
          fis_competitor_id: string | null
          gender: string
          had_wc_points_before: boolean
          id: number
          last_name: string
          nation: string
          photo_author: string | null
          photo_file: string | null
          photo_license: string | null
          photo_license_url: string | null
          photo_mode: string
          photo_page_url: string | null
          photo_path: string | null
          photo_updated_at: string | null
          popularity: number
          prev_season_points: number
          price: number
          price_note: string | null
        }
        Insert: {
          birth_date?: string | null
          bio_updated_at?: string | null
          crystal_globes?: number | null
          height_cm?: number | null
          owg_medals?: number[] | null
          skis?: string | null
          wc_best_rank?: number | null
          wc_first_season?: number | null
          wc_podiums?: number | null
          wc_wins?: number | null
          wsc_medals?: number[] | null
          active?: boolean
          disciplines?: string[]
          first_name: string
          fis_code?: string | null
          fis_competitor_id?: string | null
          gender: string
          had_wc_points_before?: boolean
          id?: never
          last_name: string
          nation: string
          photo_author?: string | null
          photo_file?: string | null
          photo_license?: string | null
          photo_license_url?: string | null
          photo_mode?: string
          photo_page_url?: string | null
          photo_path?: string | null
          photo_updated_at?: string | null
          popularity?: number
          prev_season_points?: number
          price: number
          price_note?: string | null
        }
        Update: {
          birth_date?: string | null
          bio_updated_at?: string | null
          crystal_globes?: number | null
          height_cm?: number | null
          owg_medals?: number[] | null
          skis?: string | null
          wc_best_rank?: number | null
          wc_first_season?: number | null
          wc_podiums?: number | null
          wc_wins?: number | null
          wsc_medals?: number[] | null
          active?: boolean
          disciplines?: string[]
          first_name?: string
          fis_code?: string | null
          fis_competitor_id?: string | null
          gender?: string
          had_wc_points_before?: boolean
          id?: never
          last_name?: string
          nation?: string
          photo_author?: string | null
          photo_file?: string | null
          photo_license?: string | null
          photo_license_url?: string | null
          photo_mode?: string
          photo_page_url?: string | null
          photo_path?: string | null
          photo_updated_at?: string | null
          popularity?: number
          prev_season_points?: number
          price?: number
          price_note?: string | null
        }
        Relationships: []
      }
      jury_bonus_types: {
        Row: {
          active: boolean
          code: string
          description: string
          label: string
          points: number
          sort_order: number
          updated_at: string
        }
        Insert: {
          active?: boolean
          code: string
          description?: string
          label: string
          points: number
          sort_order?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          code?: string
          description?: string
          label?: string
          points?: number
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      jury_bonuses: {
        Row: {
          athlete_id: number
          code: string
          created_at: string
          created_by: string | null
          evidence_url: string
          id: number
          points: number
          race_id: number
          source: string
        }
        Insert: {
          athlete_id: number
          code: string
          created_at?: string
          created_by?: string | null
          evidence_url: string
          id?: never
          points: number
          race_id: number
          source?: string
        }
        Update: {
          athlete_id?: number
          code?: string
          created_at?: string
          created_by?: string | null
          evidence_url?: string
          id?: never
          points?: number
          race_id?: number
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "jury_bonuses_athlete_id_fkey"
            columns: ["athlete_id"]
            isOneToOne: false
            referencedRelation: "athletes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jury_bonuses_code_fkey"
            columns: ["code"]
            isOneToOne: false
            referencedRelation: "jury_bonus_types"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "jury_bonuses_race_id_fkey"
            columns: ["race_id"]
            isOneToOne: false
            referencedRelation: "races"
            referencedColumns: ["id"]
          },
        ]
      }
      league_members: {
        Row: {
          joined_at: string
          league_id: number
          team_id: number
        }
        Insert: {
          joined_at?: string
          league_id: number
          team_id: number
        }
        Update: {
          joined_at?: string
          league_id?: number
          team_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "league_members_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "league_members_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      leagues: {
        Row: {
          closed: boolean
          created_at: string
          foto_url: string | null
          id: number
          invite_code: string
          mostra_parziali: boolean
          name: string
          owner_team_id: number
          start_round_id: number
        }
        Insert: {
          closed?: boolean
          created_at?: string
          foto_url?: string | null
          id?: never
          invite_code: string
          name: string
          owner_team_id: number
          start_round_id: number
        }
        Update: {
          closed?: boolean
          created_at?: string
          foto_url?: string | null
          id?: never
          invite_code?: string
          mostra_parziali?: boolean
          name?: string
          owner_team_id?: number
          start_round_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "leagues_owner_team_id_fkey"
            columns: ["owner_team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leagues_start_round_id_fkey"
            columns: ["start_round_id"]
            isOneToOne: false
            referencedRelation: "rounds"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string
          role: string
          user_id: string
        }
        Insert: {
          created_at?: string
          display_name?: string
          role?: string
          user_id: string
        }
        Update: {
          created_at?: string
          display_name?: string
          role?: string
          user_id?: string
        }
        Relationships: []
      }
      preset_teams: {
        Row: {
          active: boolean
          athlete_ids: number[]
          captain_id: number | null
          created_at: string
          id: number
          name: string
          season: string
          sort: number
        }
        Insert: {
          active?: boolean
          athlete_ids: number[]
          captain_id?: number | null
          created_at?: string
          id?: never
          name: string
          season: string
          sort?: number
        }
        Update: {
          active?: boolean
          athlete_ids?: number[]
          captain_id?: number | null
          created_at?: string
          id?: never
          name?: string
          season?: string
          sort?: number
        }
        Relationships: []
      }
      race_start_list: {
        Row: {
          athlete_id: number
          bib: number
          run2_order: number | null
          race_id: number
        }
        Insert: {
          athlete_id: number
          bib: number
          run2_order?: number | null
          race_id: number
        }
        Update: {
          athlete_id?: number
          bib?: number
          run2_order?: number | null
          race_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "race_start_list_athlete_id_fkey"
            columns: ["athlete_id"]
            isOneToOne: false
            referencedRelation: "athletes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "race_start_list_race_id_fkey"
            columns: ["race_id"]
            isOneToOne: false
            referencedRelation: "races"
            referencedColumns: ["id"]
          },
        ]
      }
      player_mails: {
        Row: { kind: string; sent_at: string; user_id: string }
        Insert: { kind: string; sent_at?: string; user_id: string }
        Update: { kind?: string; sent_at?: string; user_id?: string }
        Relationships: []
      }
      push_log: {
        Row: { kind: string; ref: string; sent_at: string; user_id: string }
        Insert: { kind: string; ref: string; sent_at?: string; user_id: string }
        Update: { kind?: string; ref?: string; sent_at?: string; user_id?: string }
        Relationships: []
      }
      push_prefs: {
        Row: { lock: boolean; results: boolean; start: boolean; updated_at: string; user_id: string }
        Insert: { lock?: boolean; results?: boolean; start?: boolean; updated_at?: string; user_id?: string }
        Update: { lock?: boolean; results?: boolean; start?: boolean; updated_at?: string; user_id?: string }
        Relationships: []
      }
      push_subscriptions: {
        Row: { auth: string | null; created_at: string; endpoint: string | null; expo_token: string | null; id: number; p256dh: string | null; user_id: string }
        Insert: { auth?: string | null; created_at?: string; endpoint?: string | null; expo_token?: string | null; id?: never; p256dh?: string | null; user_id?: string }
        Update: { auth?: string | null; created_at?: string; endpoint?: string | null; expo_token?: string | null; id?: never; p256dh?: string | null; user_id?: string }
        Relationships: []
      }
      race_results: {
        Row: {
          athlete_id: number
          bib: number | null
          career_first_points: boolean
          gap_to_winner_ms: number | null
          injury_dnf: boolean
          race_id: number
          rank: number | null
          run1_rank: number | null
          run2_rank: number | null
          status: string
        }
        Insert: {
          athlete_id: number
          bib?: number | null
          career_first_points?: boolean
          gap_to_winner_ms?: number | null
          injury_dnf?: boolean
          race_id: number
          rank?: number | null
          run1_rank?: number | null
          run2_rank?: number | null
          status: string
        }
        Update: {
          athlete_id?: number
          bib?: number | null
          career_first_points?: boolean
          gap_to_winner_ms?: number | null
          injury_dnf?: boolean
          race_id?: number
          rank?: number | null
          run1_rank?: number | null
          run2_rank?: number | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "race_results_athlete_id_fkey"
            columns: ["athlete_id"]
            isOneToOne: false
            referencedRelation: "athletes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "race_results_race_id_fkey"
            columns: ["race_id"]
            isOneToOne: false
            referencedRelation: "races"
            referencedColumns: ["id"]
          },
        ]
      }
      races: {
        Row: {
          country: string
          discipline: string
          fis_event_id: string | null
          fis_race_id: string | null
          gender: string
          id: number
          is_finals: boolean
          is_world_champs: boolean
          location: string
          race_date: string
          results_official: boolean
          round_id: number
          run2_time: string | null
          sfondo: string
          start_time: string | null
          status: string
          synced_at: string | null
          watch_channel: string | null
          watch_url: string | null
        }
        Insert: {
          country: string
          discipline: string
          fis_event_id?: string | null
          fis_race_id?: string | null
          gender: string
          id?: never
          is_finals?: boolean
          is_world_champs?: boolean
          location: string
          race_date: string
          results_official?: boolean
          round_id: number
          run2_time?: string | null
          sfondo?: string
          start_time?: string | null
          status?: string
          synced_at?: string | null
          watch_channel?: string | null
          watch_url?: string | null
        }
        Update: {
          country?: string
          discipline?: string
          fis_event_id?: string | null
          fis_race_id?: string | null
          gender?: string
          id?: never
          is_finals?: boolean
          is_world_champs?: boolean
          location?: string
          race_date?: string
          results_official?: boolean
          round_id?: number
          run2_time?: string | null
          sfondo?: string
          start_time?: string | null
          status?: string
          synced_at?: string | null
          watch_channel?: string | null
          watch_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "races_round_id_fkey"
            columns: ["round_id"]
            isOneToOne: false
            referencedRelation: "rounds"
            referencedColumns: ["id"]
          },
        ]
      }
      rounds: {
        Row: {
          end_date: string
          id: number
          lock_at: string | null
          number: number
          season: string
          start_date: string
          status: string
        }
        Insert: {
          end_date: string
          id?: never
          lock_at?: string | null
          number: number
          season: string
          start_date: string
          status?: string
        }
        Update: {
          end_date?: string
          id?: never
          lock_at?: string | null
          number?: number
          season?: string
          start_date?: string
          status?: string
        }
        Relationships: []
      }
      sync_runs: {
        Row: {
          finished_at: string | null
          id: number
          ok: boolean | null
          started_at: string
          summary: Json
        }
        Insert: {
          finished_at?: string | null
          id?: never
          ok?: boolean | null
          started_at?: string
          summary?: Json
        }
        Update: {
          finished_at?: string | null
          id?: never
          ok?: boolean | null
          started_at?: string
          summary?: Json
        }
        Relationships: []
      }
      team_members: {
        Row: {
          athlete_id: number
          from_round: number
          id: number
          purchase_price: number
          team_id: number
          to_round: number | null
        }
        Insert: {
          athlete_id: number
          from_round: number
          id?: never
          purchase_price: number
          team_id: number
          to_round?: number | null
        }
        Update: {
          athlete_id?: number
          from_round?: number
          id?: never
          purchase_price?: number
          team_id?: number
          to_round?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "team_members_athlete_id_fkey"
            columns: ["athlete_id"]
            isOneToOne: false
            referencedRelation: "athletes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_members_from_round_fkey"
            columns: ["from_round"]
            isOneToOne: false
            referencedRelation: "rounds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_members_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_members_to_round_fkey"
            columns: ["to_round"]
            isOneToOne: false
            referencedRelation: "rounds"
            referencedColumns: ["id"]
          },
        ]
      }
      team_rounds: {
        Row: {
          captain_id: number | null
          joker_used: boolean
          penalty: number
          points: number
          round_id: number
          team_id: number
          transfers_used: number
          vice_id: number | null
        }
        Insert: {
          captain_id?: number | null
          joker_used?: boolean
          penalty?: number
          points?: number
          round_id: number
          team_id: number
          transfers_used?: number
          vice_id?: number | null
        }
        Update: {
          captain_id?: number | null
          joker_used?: boolean
          penalty?: number
          points?: number
          round_id?: number
          team_id?: number
          transfers_used?: number
          vice_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "team_rounds_captain_id_fkey"
            columns: ["captain_id"]
            isOneToOne: false
            referencedRelation: "athletes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_rounds_round_id_fkey"
            columns: ["round_id"]
            isOneToOne: false
            referencedRelation: "rounds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_rounds_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_rounds_vice_id_fkey"
            columns: ["vice_id"]
            isOneToOne: false
            referencedRelation: "athletes"
            referencedColumns: ["id"]
          },
        ]
      }
      team_bonuses: {
        Row: {
          id: number
          team_id: number
          round_id: number
          points: number
          reason: string
          created_at: string
          created_by: string | null
        }
        Insert: {
          id?: never
          team_id: number
          round_id: number
          points: number
          reason: string
          created_at?: string
          created_by?: string | null
        }
        Update: {
          id?: never
          team_id?: number
          round_id?: number
          points?: number
          reason?: string
          created_at?: string
          created_by?: string | null
        }
        Relationships: []
      }
      team_notices: {
        Row: {
          id: number
          team_id: number
          kind: string
          amount: number
          total: number
          created_at: string
        }
        Insert: {
          id?: never
          team_id: number
          kind: string
          amount: number
          total: number
          created_at?: string
        }
        Update: {
          id?: never
          team_id?: number
          kind?: string
          amount?: number
          total?: number
          created_at?: string
        }
        Relationships: []
      }
      teams: {
        Row: {
          created_at: string
          crest: string
          extra_budget: number
          first_round_id: number | null
          foto_url: string | null
          free_transfers: number
          id: number
          joker_used: boolean
          late_lock_at: string | null
          name: string
          season: string
          user_id: string
        }
        Insert: {
          created_at?: string
          crest?: string
          extra_budget?: number
          first_round_id?: number | null
          foto_url?: string | null
          free_transfers?: number
          id?: never
          joker_used?: boolean
          late_lock_at?: string | null
          name: string
          season: string
          user_id?: string
        }
        Update: {
          created_at?: string
          crest?: string
          extra_budget?: number
          first_round_id?: number | null
          foto_url?: string | null
          free_transfers?: number
          id?: never
          joker_used?: boolean
          late_lock_at?: string | null
          name?: string
          season?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "teams_first_round_id_fkey"
            columns: ["first_round_id"]
            isOneToOne: false
            referencedRelation: "rounds"
            referencedColumns: ["id"]
          },
        ]
      }
      wc_standings: {
        Row: {
          season: string
          gender: string
          discipline: string
          fis_competitor_id: string
          rank: number
          points: number
          athlete_id: number | null
          first_name: string
          last_name: string
          nation: string
          updated_at: string
        }
        Insert: {
          season: string
          gender: string
          discipline: string
          fis_competitor_id: string
          rank: number
          points: number
          athlete_id?: number | null
          first_name: string
          last_name: string
          nation: string
          updated_at?: string
        }
        Update: {
          season?: string
          gender?: string
          discipline?: string
          fis_competitor_id?: string
          rank?: number
          points?: number
          athlete_id?: number | null
          first_name?: string
          last_name?: string
          nation?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "wc_standings_athlete_id_fkey"
            columns: ["athlete_id"]
            isOneToOne: false
            referencedRelation: "athletes"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      athlete_standings: {
        Args: { p_round_number?: number }
        Returns: {
          athlete_id: number
          first_name: string
          gender: string
          last_name: string
          nation: string
          points: number
          price: number
          races: number
          rank: number
        }[]
      }
      super_league_standings: {
        Args: never
        Returns: {
          foto_url: string | null
          league_id: number
          league_name: string
          members: number
          points: number
          rank: number
        }[]
      }
      push_public_key: { Args: never; Returns: string }
      due_player_mails: { Args: { p_season: string }; Returns: { user_id: string; email: string; kind: string }[] }
      claim_player_mail: { Args: { p_user: string; p_kind: string }; Returns: string | null }
      stop_player_mails: { Args: { p_token: string }; Returns: boolean }
      push_keys: { Args: never; Returns: { public_key: string; private_key: string }[] }
      moderation_alert: { Args: never; Returns: { user_id: string; latest_report: number; open_reports: number }[] }
      create_league: { Args: { p_name: string; p_start_round?: number }; Returns: Json }
      join_league: { Args: { p_code: string }; Returns: Json }
      league_standings: {
        Args: { p_league_id: number }
        Returns: {
          last_round_points: number
          points: number
          rank: number
          rounds_won: number
          team_id: number
          team_name: string
        }[]
      }
      leave_league: { Args: { p_league_id: number }; Returns: undefined }
      month_standings: {
        Args: { p_month?: string }
        Returns: {
          last_round_points: number
          points: number
          rank: number
          rounds_won: number
          team_id: number
          team_name: string
        }[]
      }
      my_leagues: { Args: never; Returns: Json }
      remove_league_member: { Args: { p_league_id: number; p_team_id: number }; Returns: undefined }
      race_standings: {
        Args: { p_race_id: number }
        Returns: {
          last_round_points: number
          points: number
          rank: number
          rounds_won: number
          team_id: number
          team_name: string
        }[]
      }
      round_standings: {
        Args: { p_round_number?: number }
        Returns: {
          last_round_points: number
          points: number
          rank: number
          rounds_won: number
          team_id: number
          team_name: string
        }[]
      }
      admin_add_team_bonus: { Args: { p_team_id: number; p_points: number; p_reason: string }; Returns: number }
      admin_feedback: { Args: never; Returns: Json }
      admin_reports: { Args: never; Returns: Json }
      admin_moderate: {
        Args: { p_team_id: number | null; p_league_id: number | null; p_action: string }
        Returns: undefined
      }
      block_team: { Args: { p_team_id: number }; Returns: undefined }
      my_blocks: { Args: never; Returns: Json }
      unblock_team: { Args: { p_team_id: number }; Returns: undefined }
      report_content: {
        Args: { p_team_id: number | null; p_league_id: number | null; p_reason: string }
        Returns: undefined
      }
      admin_delete_team_bonus: { Args: { p_id: number }; Returns: undefined }
      admin_set_extra_budget: { Args: { p_team_id: number; p_extra: number }; Returns: undefined }
      classifica_parziale_lega: {
        Args: { p_league_id: number; p_race_id: number }
        Returns: { team_id: number; team_name: string; foto_url: string | null; points: number; rank: number }[]
      }
      refresh_season_standings: { Args: never; Returns: number }
      season_standings: {
        Args: never
        Returns: {
          last_round_points: number
          points: number
          rank: number
          rounds_won: number
          team_id: number
          team_name: string
        }[]
      }
      send_feedback: {
        Args: { p_language?: string; p_message: string; p_platform?: string }
        Returns: undefined
      }
      set_league_photo: {
        Args: { p_league_id: number; p_url: string | null }
        Returns: Json
      }
      update_league: {
        Args: { p_closed?: boolean; p_league_id: number; p_name?: string; p_start_round?: number }
        Returns: Json
      }
      worlds_standings: {
        Args: never
        Returns: {
          last_round_points: number
          points: number
          rank: number
          rounds_won: number
          team_id: number
          team_name: string
        }[]
      }
      app_now: { Args: never; Returns: string }
      create_team: { Args: { p_name: string }; Returns: Json }
      current_season: { Args: never; Returns: string }
      delete_my_account: { Args: never; Returns: undefined }
      team_name_check: { Args: { p_name: string }; Returns: Json }
      team_card: { Args: { p_team_id: number }; Returns: Json }
      team_points_history: { Args: { p_team_id: number }; Returns: Json }
      is_admin: { Args: never; Returns: boolean }
      is_league_member: { Args: { p_league_id: number }; Returns: boolean }
      lineup_at: {
        Args: { p_round_number: number; p_team_id: number }
        Returns: {
          athlete_id: number
          from_round: number
          id: number
          purchase_price: number
          team_id: number
          to_round: number | null
        }[]
        SetofOptions: {
          from: "*"
          to: "team_members"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      my_team_state: { Args: never; Returns: Json }
      open_round: {
        Args: { p_season: string }
        Returns: {
          end_date: string
          id: number
          lock_at: string | null
          number: number
          season: string
          start_date: string
          status: string
        }
        SetofOptions: {
          from: "*"
          to: "rounds"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      owns_league_photo: { Args: { p_name: string }; Returns: boolean }
      owns_team: { Args: { p_team_id: number }; Returns: boolean }
      round_in_progress: {
        Args: { p_season: string }
        Returns: {
          end_date: string
          id: number
          lock_at: string | null
          number: number
          season: string
          start_date: string
          status: string
        }
        SetofOptions: {
          from: "*"
          to: "rounds"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      round_lock_at: {
        Args: { p_round: Database["public"]["Tables"]["rounds"]["Row"] }
        Returns: string
      }
      round_unlock_at: {
        Args: { p_round: Database["public"]["Tables"]["rounds"]["Row"] }
        Returns: string
      }
      save_lineup: {
        Args: {
          p_athlete_ids: number[]
          p_captain_id: number
          p_use_joker?: boolean
          p_vice_id: number | null
        }
        Returns: Json
      }
      team_free_transfers: {
        Args: { p_round_number: number; p_team_id: number }
        Returns: number
      }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
