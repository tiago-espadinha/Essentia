import { getSupabase, PasswordRecovery, SuiteAccountPanel, useAuth } from '@essentia/supabase'
import { t } from './locale'

export function Account() {
  const client = getSupabase()
  const auth = useAuth(client)
  return <><SuiteAccountPanel auth={auth} client={client} intro={t('Sign in to use your account in Folio, Acta, Virtus and Merces. Local work is added only when you choose in each app.')} />{client && <PasswordRecovery client={client} />}</>
}
