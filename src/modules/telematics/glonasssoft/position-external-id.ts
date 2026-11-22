export function glonassSoftPositionExternalId(externalVehicleId: string, recordedAt: Date): string {
  return `${externalVehicleId}:${recordedAt.toISOString()}`;
}
