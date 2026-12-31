export const event = {
  name: "North East Trade & Culture Expo",
  host: "Mazel Group of Companies",
  dates: "19–21 March 2027",
  venue: "Guwahati, Assam",
  fee: 100, // INR paise: 100 paise = ₹1. Never change this to 1.
};
export const states = [
  "Arunachal Pradesh",
  "Assam",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Sikkim",
  "Tripura",
];
export const categories = [
  "Food & Beverages",
  "Clothing & Textiles",
  "Jewellery",
  "Handicrafts & Artifacts",
  "Other Products",
];
export type Application = {
  name: string;
  mobile: string;
  whatsapp: string;
  email: string;
  state: string;
  district: string;
  address: string;
  business: string;
  category: string;
  description: string;
  representatives: number;
};
export type Registration = Application & {
  id: string;
  created: string;
  status: string;
  payment_status: string;
  amount: number;
  order_id: string | null;
  payment_id: string | null;
  paid_at: string | null;
};
