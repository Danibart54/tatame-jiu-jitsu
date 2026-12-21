# Publicação do Tatame

Em [Actions → Firebase Hosting](https://github.com/Danibart54/tatame-jiu-jitsu/actions/workflows/publicar.yml), o dono seleciona **Run workflow** na `main`, informa o SHA completo de 40 caracteres e escolhe a operação. Cada envio requer essa aprovação manual. Um push executa a revisão, sem publicar. Use uma nova execução para repetir uma tentativa.

- **verificar** é o padrão. Compara os arquivos do commit com o site em produção. Funciona antes de configurar o Google Cloud.
- **publicar** envia o commit atual da `main` após a [Revisão do Tatame](https://github.com/Danibart54/tatame-jiu-jitsu/actions/workflows/revisao.yml) ficar verde. Antes de obter acesso ao Firebase, o [fiscal de qualidade](fiscal-qualidade.md) confere os arquivos de dados preparados. Guarde o SHA da versão anterior antes de publicar.
- **restaurar** republica os arquivos públicos de um commit anterior da `main`. A versão v35 conferida em produção corresponde a `0e602ea7fd7c9d31628a2331d844c02c5a1e38e0`.

Todas as operações exigem uma revisão bem-sucedida do push correspondente ainda disponível no GitHub. O workflow usa a configuração de cabeçalhos atual e extrai apenas arquivos regulares de `public/`. O Firestore, suas regras e os registros dos alunos ficam intactos.

Após cada envio, o verificador consulta o endereço público de cada arquivo e compara todo o conteúdo, com novas tentativas durante a propagação. Se a verificação falhar, o envio pode já estar ativo. Rode **verificar** novamente e, se necessário, aprove **restaurar**. Se a revisão expirou ou o GitHub está indisponível, abra o [histórico do Firebase Hosting](https://console.firebase.google.com/project/jiu-jitsu-machine/hosting), escolha uma versão conhecida e use **Reverter**. A restauração exige decisão do dono.

## Configuração única para enviar

1. No GitHub, em **Settings → Environments**, crie `producao`, permita apenas a branch `main` e, se quiser uma segunda confirmação, habilite **Required reviewers**. Proteja alterações do workflow na `main`.
2. No Google Cloud Shell com permissão administrativa do projeto, rode o bloco abaixo uma vez. Ele cria uma identidade de implantação com tokens temporários, limitada ao dono e a este workflow manual de produção. Se algum recurso já existir, confira as permissões antes de reutilizá-lo.

```bash
(
set -eu
P=jiu-jitsu-machine
N=$(gcloud projects describe "$P" --format='value(projectNumber)')
SA=tatame-hosting@$P.iam.gserviceaccount.com
POOL=projects/$N/locations/global/workloadIdentityPools/tatame-publicacao
gcloud services enable iam.googleapis.com iamcredentials.googleapis.com sts.googleapis.com firebasehosting.googleapis.com --project="$P"
gcloud iam service-accounts create tatame-hosting --project="$P"
gcloud projects add-iam-policy-binding "$P" --member="serviceAccount:$SA" --role=roles/firebasehosting.admin --condition=None
gcloud iam workload-identity-pools create tatame-publicacao --project="$P" --location=global
gcloud iam workload-identity-pools providers create-oidc github \
  --project="$P" --location=global --workload-identity-pool=tatame-publicacao \
  --issuer-uri=https://token.actions.githubusercontent.com \
  --attribute-mapping="google.subject=assertion.sub,attribute.repository_id=assertion.repository_id" \
  --attribute-condition="assertion.repository_id=='1500601802' && assertion.repository_owner_id=='166755984' && assertion.actor_id=='166755984' && assertion.ref=='refs/heads/main' && assertion.event_name=='workflow_dispatch' && assertion.environment=='producao' && assertion.workflow_ref=='Danibart54/tatame-jiu-jitsu/.github/workflows/publicar.yml@refs/heads/main'"
gcloud iam service-accounts add-iam-policy-binding "$SA" --project="$P" \
  --role=roles/iam.workloadIdentityUser \
  --member="principalSet://iam.googleapis.com/$POOL/attribute.repository_id/1500601802"
echo "GCP_WORKLOAD_IDENTITY_PROVIDER=$POOL/providers/github"
echo "GCP_SERVICE_ACCOUNT=$SA"
)
```

3. No ambiente `producao` do GitHub, cadastre as duas **Environment variables** exibidas no final do bloco. Não gere nem envie chaves JSON. Aguarde a propagação das permissões por alguns minutos antes de publicar.
