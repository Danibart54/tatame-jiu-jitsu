import { ApiOkResponse } from "@nestjs/swagger";
import {
  Controller,
  Get,
  Delete,
  ForbiddenException,
  Headers,
  Req,
} from "@nestjs/common";
import { ApiBearerAuth, ApiHeader } from "@nestjs/swagger";
import { Db, digest, lock } from "../db";
import { Uid } from "../auth";
import { ReadCache } from "../platform/cache";

@ApiBearerAuth()
@Controller("me")
export class Privacy {
  constructor(
    private db: Db,
    private cache: ReadCache,
  ) {}
  @Get("export")
  @ApiOkResponse({ schema: { type: "object", additionalProperties: true } })
  export(@Uid() uid: string) {
    return this.db.$transaction(
      async (tx) => ({
        uid,
        training: await tx.training.findMany({
          where: { uid, deleted: false },
          include: { submissions: true },
        }),
        attempts: await tx.attempt.findMany({ where: { uid } }),
        state: await tx.studentState.findUnique({ where: { uid } }),
        archives: await tx.studentArchive.findMany({ where: { uid } }),
        agents: await tx.agentSuggestion.findMany({ where: { uid } }),
        events: await tx.event.findMany({
          where: { uid },
          select: { kind: true, createdAt: true, entity: true },
        }),
      }),
      { isolationLevel: "RepeatableRead" },
    );
  }
  // A conta de autenticação pode ser compartilhada por outros aplicativos do projeto Firebase.
  @Delete()
  @ApiOkResponse({ schema: { type: "object", additionalProperties: true } })
  @ApiHeader({
    name: "X-Confirm-Erasure",
    required: true,
    description: "DELETE-TATAME",
  })
  async erase(
    @Uid() uid: string,
    @Headers("x-confirm-erasure") confirm: string,
    @Req() req: { authTime?: number },
  ) {
    const age = Date.now() / 1000 - Number(req.authTime);
    if (confirm !== "DELETE-TATAME" || !(age >= 0 && age <= 300))
      throw new ForbiddenException("Entre novamente e confirme a exclusão");
    await this.db.$transaction(async (tx) => {
      await lock(tx, "student:" + uid);
      await tx.erasure.upsert({
        where: { uid: digest(uid) },
        create: { uid: digest(uid) },
        update: {},
      });
      await tx.training.deleteMany({ where: { uid } });
      await tx.operation.deleteMany({ where: { uid } });
      await tx.attempt.deleteMany({ where: { uid } });
      await tx.studentState.deleteMany({ where: { uid } });
      await tx.studentArchive.deleteMany({ where: { uid } });
      await tx.event.deleteMany({ where: { uid } });
      await tx.agentAccess.deleteMany({ where: { uid } });
      await tx.agentSuggestion.deleteMany({ where: { uid } });
      await tx.adminLog.updateMany({
        where: { uid },
        data: { uid: "removed" },
      });
    });
    this.cache.clear(uid);
    return { deleted: true, scope: "tatame-postgres" };
  }
}
