import { Db, digest } from './db';
import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  ServiceUnavailableException,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

export const Public = () => SetMetadata('access', 'public');
export const Auditor = () => SetMetadata('access', 'audit');
export const Admin = () => SetMetadata('access', 'admin');
export const Uid = createParamDecorator(
  (_, ctx: ExecutionContext) => ctx.switchToHttp().getRequest().uid,
);
@Injectable()
export class FirebaseVerifier {
  async verify(token: string): Promise<{
    uid: string;
    admin?: boolean;
    auditor?: boolean;
    auth_time?: number;
  }> {
    const projectId = process.env.FIREBASE_PROJECT_ID;
    if (!projectId || process.env.FIREBASE_AUTH_EMULATOR_HOST)
      throw new ServiceUnavailableException('Firebase Auth não configurado');
    const app = getApps()[0] ?? initializeApp({ projectId });
    try {
      // Sem credencial do Google, vale a assinatura do token, que dura até uma hora.
      // Conferir a revogação exige credencial de servidor e só liga onde ela existir.
      return await getAuth(app).verifyIdToken(
        token,
        !!process.env.GOOGLE_APPLICATION_CREDENTIALS,
      );
    } catch (e: any) {
      if (
        /^auth\/(id-token-|argument-error|invalid-id-token|user-disabled|user-not-found)/.test(
          e.code,
        )
      )
        throw new UnauthorizedException();
      throw new ServiceUnavailableException('Falha na verificação do Firebase');
    }
  }
}
@Injectable()
export class Access implements CanActivate {
  constructor(
    private reflector: Reflector,
    private db: Db,
    private verifier: FirebaseVerifier,
  ) {}
  async canActivate(ctx: ExecutionContext) {
    const mode = this.reflector.getAllAndOverride('access', [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (mode === 'public') return true;
    const req = ctx.switchToHttp().getRequest();
    const token = /^Bearer ([^\s]+)$/i.exec(
      req.headers.authorization ?? '',
    )?.[1];
    if (!token) throw new UnauthorizedException();
    const claims = await this.verifier.verify(token);
    if (!claims.uid) throw new UnauthorizedException();
    if (mode === 'admin' && claims.admin !== true)
      throw new ForbiddenException();
    if (mode === 'audit' && claims.admin !== true && claims.auditor !== true)
      throw new ForbiddenException();
    if (
      await this.db.erasure.findUnique({ where: { uid: digest(claims.uid) } })
    )
      throw new ForbiddenException();
    req.authTime = claims.auth_time;
    req.uid = claims.uid;
    return true;
  }
}
