import islManifest from '../../../packs/isl/manifest.json';
import aslManifest from '../../../packs/asl/manifest.json';
import bslManifest from '../../../packs/bsl/manifest.json';
import auslanManifest from '../../../packs/auslan/manifest.json';
import type { SignPackManifest } from '@/types';

export const SIGN_PACKS: Record<SignPackManifest['id'], SignPackManifest> = {
  isl: islManifest as SignPackManifest,
  asl: aslManifest as SignPackManifest,
  bsl: bslManifest as SignPackManifest,
  auslan: auslanManifest as SignPackManifest,
};

export function getSignPack(id: SignPackManifest['id']): SignPackManifest {
  return SIGN_PACKS[id] ?? SIGN_PACKS.isl;
}
