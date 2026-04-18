export interface CreateSchoolInput {
  name: string;
  slug: string;
  email: string;
  phone?: string;
  city?: string;
  state?: string;
  country?: string;
  schoolAdmin: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    phone?: string;
  };
}

export interface UpdateSchoolStatusInput {
  status: "ACTIVE" | "SUSPENDED" | "ARCHIVED";
}
