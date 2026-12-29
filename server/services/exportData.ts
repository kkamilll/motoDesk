import type { WorkshopRepository } from '../db/types.js';

export async function buildExportPayload(repo: WorkshopRepository) {
  const [orders, customers, vehicles, bays, mechanics, inventory, bookings, vehicleHistory, reminders, settings] =
    await Promise.all([
      repo.listOrders(),
      repo.listCustomers(),
      repo.listVehicles(),
      repo.listBays(),
      repo.listMechanics(),
      repo.listInventory(),
      repo.listBookings(),
      repo.listAllVehicleHistory(),
      repo.listReminders(),
      repo.getSettings()
    ]);
  return {
    orders,
    customers,
    vehicles,
    bays,
    mechanics,
    inventory,
    bookings,
    vehicleHistory,
    reminders,
    settings,
    exportedAt: new Date().toISOString()
  };
}
