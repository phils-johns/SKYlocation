type Table<Row> = {
  Row: Row;
  Insert: Partial<Row>;
  Update: Partial<Row>;
  Relationships: [];
};

export interface Database {
  public: {
    Tables: {
      profiles: Table<{
        id: string;
        role: string;
        is_active: boolean;
      }>;
      sky_location_listings: Table<{
        id: string;
        title: string;
        description: string;
        location: string;
        listing_type: "property" | "room" | "car";
        rental_period: "hour" | "day" | "month";
        price_fcfa: number;
        image_url: string;
        image_path: string;
        is_published: boolean;
        is_available: boolean;
        created_at: string;
      }>;
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
