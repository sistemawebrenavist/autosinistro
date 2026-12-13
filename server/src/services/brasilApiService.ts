import axios from 'axios';
import { env } from '../config/env';
import { isValidCnpj, onlyDigits } from '../validators/addressValidator';

const BASE_URL = env.BRASILAPI_BASE_URL || 'https://brasilapi.com.br';

const client = axios.create({
  baseURL: BASE_URL,
  timeout: 10000,
});

interface CacheEntry<T> {
  expiresAt: number;
  data: T;
}

const cepCache = new Map<string, CacheEntry<CepResult>>();
let banksCache: CacheEntry<BankItem[]> | null = null;

export interface CepResult {
  cep: string;
  street: string;
  neighborhood: string;
  city: string;
  state: string;
  location?: {
    latitude?: string;
    longitude?: string;
  };
}

export interface CnpjResult {
  cnpj: string;
  legalName: string;
  tradeName: string;
  status: string;
  email: string;
  phone: string;
  address: {
    zipCode: string;
    street: string;
    number: string;
    complement: string;
    neighborhood: string;
    city: string;
    state: string;
  };
}

export interface BankItem {
  code: number | null;
  ispb: string;
  name: string;
  fullName: string;
}

export async function lookupCep(rawCep: string): Promise<CepResult> {
  const cep = onlyDigits(rawCep);
  if (cep.length !== 8) {
    throw Object.assign(new Error('Informe um CEP válido com 8 dígitos.'), { status: 400 });
  }

  const cached = cepCache.get(cep);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  try {
    const { data } = await client.get(`/api/cep/v2/${cep}`);
    const result: CepResult = {
      cep: onlyDigits(String(data.cep || cep)),
      street: String(data.street || ''),
      neighborhood: String(data.neighborhood || ''),
      city: String(data.city || ''),
      state: String(data.state || '').toUpperCase(),
      location: data.location?.coordinates
        ? {
            latitude: data.location.coordinates.latitude,
            longitude: data.location.coordinates.longitude,
          }
        : undefined,
    };

    cepCache.set(cep, {
      data: result,
      expiresAt: Date.now() + 1000 * 60 * 60 * 24,
    });

    return result;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) {
      throw Object.assign(new Error('CEP não encontrado. Verifique o número ou preencha o endereço manualmente.'), {
        status: 404,
      });
    }
    throw Object.assign(
      new Error('Não foi possível consultar o CEP no momento. Você pode preencher o endereço manualmente.'),
      { status: 502 }
    );
  }
}

export async function lookupCnpj(rawCnpj: string): Promise<CnpjResult> {
  const cnpj = onlyDigits(rawCnpj);
  if (!isValidCnpj(cnpj)) {
    throw Object.assign(new Error('Informe um CNPJ válido com 14 dígitos.'), { status: 400 });
  }

  try {
    const { data } = await client.get(`/api/cnpj/v1/${cnpj}`);
    const streetPrefix = data.descricao_tipo_de_logradouro ? `${data.descricao_tipo_de_logradouro} ` : '';
    return {
      cnpj,
      legalName: String(data.razao_social || ''),
      tradeName: String(data.nome_fantasia || ''),
      status: String(data.descricao_situacao_cadastral || ''),
      email: String(data.email || ''),
      phone: onlyDigits(String(data.ddd_telefone_1 || '')),
      address: {
        zipCode: onlyDigits(String(data.cep || '')),
        street: `${streetPrefix}${data.logradouro || ''}`.trim(),
        number: String(data.numero || ''),
        complement: String(data.complemento || ''),
        neighborhood: String(data.bairro || ''),
        city: String(data.municipio || ''),
        state: String(data.uf || '').toUpperCase(),
      },
    };
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) {
      throw Object.assign(new Error('CNPJ não localizado na base pública.'), { status: 404 });
    }
    throw Object.assign(
      new Error('Não foi possível consultar o CNPJ agora. Você pode preencher os dados manualmente.'),
      { status: 502 }
    );
  }
}

export async function listBanks(): Promise<BankItem[]> {
  if (banksCache && banksCache.expiresAt > Date.now()) {
    return banksCache.data;
  }

  try {
    const { data } = await client.get<Array<{ code: number | null; ispb: string; name: string; fullName: string }>>(
      '/api/banks/v1'
    );
    const banks: BankItem[] = data
      .filter((b) => Boolean(b.name))
      .map((b) => ({
        code: b.code,
        ispb: b.ispb,
        name: b.name,
        fullName: b.fullName || b.name,
      }))
      .sort((a, b) => (a.code ?? 99999) - (b.code ?? 99999));

    banksCache = {
      data: banks,
      expiresAt: Date.now() + 1000 * 60 * 60 * 24,
    };

    return banks;
  } catch {
    throw Object.assign(new Error('Não foi possível carregar a lista oficial de bancos agora.'), {
      status: 502,
    });
  }
}

export async function lookupNcm(rawCode: string): Promise<unknown> {
  const code = onlyDigits(rawCode);
  if (code.length < 4) {
    throw Object.assign(new Error('Informe um código NCM válido.'), { status: 400 });
  }
  try {
    const { data } = await client.get(`/api/ncm/v1/${code}`);
    return data;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) {
      throw Object.assign(new Error('Código NCM não encontrado.'), { status: 404 });
    }
    throw Object.assign(new Error('Não foi possível consultar o código NCM no momento.'), { status: 502 });
  }
}
