import crypto from 'crypto';

export interface OrderParams {
  symbol: string;
  side: 'BUY' | 'SELL';
  type: 'MARKET' | 'LIMIT';
  quantity: number;
  price?: number;
}

export class BinanceClient {
  private baseUrl: string;
  private apiKey: string;
  private secretKey: string;

  constructor(apiKey: string, secretKey: string) {
    this.baseUrl = process.env.BINANCE_TESTNET_URL || 'https://testnet.binance.vision';
    this.apiKey = apiKey;
    this.secretKey = secretKey;
  }

  private generateSignature(params: string): string {
    return crypto
      .createHmac('sha256', this.secretKey)
      .update(params)
      .digest('hex');
  }

  async placeOrder(params: OrderParams): Promise<any> {
    const timestamp = Date.now();
    const queryParams = new URLSearchParams({
      symbol: params.symbol,
      side: params.side,
      type: params.type,
      quantity: params.quantity.toString(),
      timestamp: timestamp.toString(),
    });

    if (params.price) {
      queryParams.append('price', params.price.toString());
    }

    const signature = this.generateSignature(queryParams.toString());
    queryParams.append('signature', signature);

    const url = `${this.baseUrl}/api/v3/order?${queryParams.toString()}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'X-MBX-APIKEY': this.apiKey,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Binance API error: ${error}`);
    }

    return await response.json();
  }

  async getAccountInfo(): Promise<any> {
    const timestamp = Date.now();
    const queryParams = new URLSearchParams({
      timestamp: timestamp.toString(),
    });

    const signature = this.generateSignature(queryParams.toString());
    const url = `${this.baseUrl}/api/v3/account?${queryParams.toString()}&signature=${signature}`;

    const response = await fetch(url, {
      headers: {
        'X-MBX-APIKEY': this.apiKey,
      },
    });

    if (!response.ok) {
      throw new Error('Failed to fetch account info');
    }

    return await response.json();
  }
}