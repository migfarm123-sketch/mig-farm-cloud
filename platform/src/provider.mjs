export class ProviderUnavailable extends Error {
  constructor() { super('Vendor API is not configured'); this.name = 'ProviderUnavailable'; }
}

// The vendor adapter must return accepted and confirmed as distinct states.
// A future Xiaoma implementation will use only documented API endpoints.
export const unconfiguredProvider = {
  isCommandAllowed() { return false; },
  async sendCommand() { throw new ProviderUnavailable(); },
  async getCommandStatus() { throw new ProviderUnavailable(); },
  async fetchReadings() { throw new ProviderUnavailable(); },
  async getOnlineStatus() { throw new ProviderUnavailable(); },
  async getControlStatus() { throw new ProviderUnavailable(); },
  async fetchControlLog() { throw new ProviderUnavailable(); },
  async fetchHistory() { throw new ProviderUnavailable(); },
  async listDevices() { throw new ProviderUnavailable(); }
};
