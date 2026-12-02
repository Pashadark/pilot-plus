export type RentalConstructorSectionId =
  'general' | 'client' | 'documents' | 'vehicle' | 'terms' | 'handover' | 'review';

export type RentalConstructorSectionStatus = 'idle' | 'complete' | 'warning' | 'error';

export type RentalCounterpartyType = 'INDIVIDUAL' | 'LEGAL_ENTITY';

export type RentalLegalEntityDetails = {
  fullName: string;
  shortName?: string;
  inn: string;
  kpp: string;
  ogrn: string;
  legalAddress: string;
  actualAddress?: string;
  directorName: string;
  representativeAuthority: 'CHARTER' | 'POWER_OF_ATTORNEY';
  representativeAuthorityDetails?: string;
  phone?: string;
  email?: string;
};

export const emptyRentalLegalEntity: RentalLegalEntityDetails = {
  fullName: '',
  shortName: '',
  inn: '',
  kpp: '',
  ogrn: '',
  legalAddress: '',
  actualAddress: '',
  directorName: '',
  representativeAuthority: 'CHARTER',
  representativeAuthorityDetails: '',
  phone: '',
  email: '',
};

export type RentalAllowedDriver = {
  fullName: string;
  licenseSeries: string;
  licenseNumber: string;
};

export type RentalConstructorState = {
  companyId?: string;
  rentalId?: string;
  expectedUpdatedAt?: string;
  agreementType: 'STANDARD' | 'LEASE_TO_OWN';
  counterpartyType?: RentalCounterpartyType;
  legalEntity?: RentalLegalEntityDetails;
  clientMode: 'existing' | 'new';
  clientId?: string;
  clientFullName?: string;
  clientPhone?: string | null;
  clientUpdatedAt?: string;
  documentsReady?: boolean;
  vehicleId?: string;
  vehicleAvailable?: boolean;
  startsAt?: string;
  endsAt?: string;
  dailyRateMinor?: number;
  discountPercent?: number;
  depositMinor?: number;
  includedMileageKm?: number | null;
  pickupAddress?: string;
  returnAddress?: string;
  territory?: string;
  territoryRegionCodes?: string[];
  paymentTerms?: string;
  startMileageKm?: number;
  startFuelPercent?: number;
  conditions?: string;
  allowedDrivers?: RentalAllowedDriver[];
  rentReceived?: boolean;
  depositReceived?: boolean;
  paymentMethod?: 'CASH' | 'CARD' | 'TRANSFER' | 'OTHER';
};
