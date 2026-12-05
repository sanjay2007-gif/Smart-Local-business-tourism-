export type UserRole = 'tourist' | 'business_owner' | 'admin';

export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  phone: string | null;
  bio: string | null;
  preferredRegion: string | null;
  role: UserRole;
  isActive: boolean;
}

export interface Destination {
  id: number;
  name: string;
  slug: string;
  state: string;
  region: string;
  tagline: string;
  description: string;
  imageUrl: string;
  bestSeason: string;
  latitude: number;
  longitude: number;
  attractions: string[];
  isFeatured: boolean;
  businessCount?: number;
}

export interface BusinessCategory {
  id: number;
  name: string;
  slug: string;
  description: string;
  iconName: string;
}

export interface BusinessService {
  id: number;
  businessId: number;
  title: string;
  description: string;
  price: number;
  priceUnit: string;
  durationLabel: string;
  maxGuests: number;
  isActive: boolean;
}

export interface BusinessSummary {
  id: number;
  ownerUid?: string;
  name: string;
  slug: string;
  shortSummary: string;
  description?: string;
  address?: string;
  latitude: number;
  longitude: number;
  contactEmail?: string;
  contactPhone?: string;
  coverImageUrl: string;
  basePrice: number;
  priceUnit: string;
  approvalStatus?: string;
  rejectionReason?: string | null;
  isFeatured?: boolean;
  averageRating: number;
  reviewCount: number;
  destinationId?: number;
  destinationName: string;
  destinationSlug: string;
  destinationState?: string;
  categoryId?: number;
  categoryName: string;
  categorySlug: string;
  ownerName?: string;
  ownerBio?: string | null;
  reason?: string;
  services?: BusinessService[];
}

export interface BusinessImage {
  id: number;
  businessId: number;
  imageUrl: string;
  caption: string | null;
  sortOrder: number;
}

export interface ReviewItem {
  id: number;
  bookingId?: number;
  businessId?: number;
  rating: number;
  title: string;
  comment: string;
  ownerReply: string | null;
  isReported?: boolean;
  createdAt: string;
  touristName?: string;
  businessName?: string;
  businessSlug?: string;
}

export interface BookingRecord {
  id: number;
  bookingCode: string;
  touristUid?: string;
  businessId: number;
  serviceId: number;
  startDate: string;
  endDate: string;
  guests: number;
  totalPrice: number;
  specialRequests: string | null;
  contactName?: string;
  contactPhone?: string;
  status: 'Pending' | 'Confirmed' | 'Rejected' | 'Cancelled' | 'Completed';
  ownerNote: string | null;
  createdAt: string;
  businessName: string;
  businessSlug: string;
  businessImage?: string;
  serviceTitle: string;
  servicePriceUnit?: string;
  hasReview?: boolean;
}

export interface ItineraryItemRecord {
  id: number;
  itineraryId?: number;
  dayNumber: number;
  sortOrder: number;
  timeSlot: string;
  title: string;
  category: string;
  businessId: number | null;
  notes: string | null;
  businessName?: string | null;
  businessSlug?: string | null;
}

export interface ItineraryRecord {
  id: number;
  title: string;
  destinationId: number | null;
  startDate: string | null;
  endDate: string | null;
  notes: string | null;
  destinationName?: string | null;
  destinationSlug?: string | null;
  items: ItineraryItemRecord[];
}

export interface NotificationRecord {
  id: number;
  title: string;
  message: string;
  type: string;
  relatedId: number | null;
  isRead: boolean;
  createdAt: string;
}
