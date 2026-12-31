import { KnowledgeService } from "./learning/knowledge";
import { Module } from "@nestjs/common";
import { Library, Quizzes } from "./catalog";
import { Training, Student } from "./student";
import { AdminApi } from "./queue";
import { Privacy } from "./learning/privacy";
import { State } from "./learning/state";
import { Agents, MyAgents, Rules } from "./learning/agents";
import { Operations } from "./platform/operations";
import { Dispatcher } from "./platform/events";

@Module({ controllers: [Library] })
export class ContentModule {}
@Module({
  providers: [KnowledgeService, Rules],
  controllers: [Training, Student, Quizzes, Privacy, State, MyAgents, Agents],
})
export class LearningModule {}
@Module({ controllers: [AdminApi] })
export class CurationModule {}
@Module({ controllers: [Operations], providers: [Dispatcher] })
export class OperationsModule {}
