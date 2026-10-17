import { ExotelProvider } from './ExotelProvider';
import { ITelephoneProvider } from './ITelephoneProvider';
import { SimulationProvider } from './SimulationProvider';

export class TelephoneProviderFactory {
  private static instance: ITelephoneProvider | null = null;

  static getProvider(): ITelephoneProvider {
    if (this.instance) {
      return this.instance;
    }

    const providerType = (process.env.TELEPHONE_PROVIDER || 'simulation').toLowerCase();

    if (providerType === 'exotel') {
      const exotelProvider = new ExotelProvider();
      const check = exotelProvider.validateConfiguration();
      if (!check.valid) {
        const errorMsg = `[TelephoneProviderFactory] TELEPHONE_PROVIDER is set to 'exotel', but required configuration is missing: ${check.missing.join(', ')}. Please set these environment variables in your server .env file.`;
        console.error(errorMsg);
        throw new Error(errorMsg);
      }
      this.instance = exotelProvider;
      return this.instance;
    }

    if (providerType === 'simulation') {
      this.instance = new SimulationProvider();
      return this.instance;
    }

    // Explicit fallback with clear warning if unrecognized string passed
    console.warn(
      `[TelephoneProviderFactory] Unknown provider '${providerType}'. Defaulting to SimulationProvider for safe local development.`
    );
    this.instance = new SimulationProvider();
    return this.instance;
  }

  static setProvider(provider: ITelephoneProvider | null) {
    this.instance = provider;
  }

  /**
   * Returns current provider status and readiness without throwing
   */
  static getProviderStatus(): {
    provider: string;
    mode: 'SIMULATION' | 'REAL';
    configured: boolean;
    missingConfig?: string[];
    virtualNumber?: string;
  } {
    const providerType = (process.env.TELEPHONE_PROVIDER || 'simulation').toLowerCase();

    if (providerType === 'exotel') {
      const exotel = new ExotelProvider();
      const check = exotel.validateConfiguration();
      return {
        provider: 'EXOTEL',
        mode: 'REAL',
        configured: check.valid,
        missingConfig: check.missing,
        virtualNumber: process.env.EXOTEL_VIRTUAL_NUMBER || undefined,
      };
    }

    return {
      provider: 'SIMULATION',
      mode: 'SIMULATION',
      configured: true,
      virtualNumber: '1800-WORKFORCE',
    };
  }
}
