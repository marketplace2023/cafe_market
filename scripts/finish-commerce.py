from pathlib import Path
def edit(path, fn):
    p=Path(path)
    p.write_text(fn(p.read_text(encoding='utf-8')),encoding='utf-8')
def tokens(s):
    start=s.index("const {rows:[t]}=await tx.query('SELECT * FROM account_tokens")
    end=s.index("await tx.query('UPDATE account_tokens SET used_at",start)
    return s[:start]+'''const {rows:[ref]}=await tx.query('SELECT user_id FROM account_tokens WHERE token_hash=$1 AND kind=$2',[digest(d.token),d.kind]);if(!ref)throw new HTTPException(400,{message:'El enlace venció o ya fue utilizado'});const {rows:[u]}=await tx.query("SELECT id FROM users WHERE id=$1 AND status='activo' FOR UPDATE",[ref.user_id]);if(!u)throw notFound();const {rows:[t]}=await tx.query('SELECT * FROM account_tokens WHERE token_hash=$1 AND kind=$2 AND used_at IS NULL AND expires_at>now() FOR UPDATE',[digest(d.token),d.kind]);if(!t)throw new HTTPException(400,{message:'El enlace venció o ya fue utilizado'});'''+s[end:]
edit('apps/api/src/platform.ts',tokens)
edit('apps/web/src/App.tsx',lambda s:s.replace('onClick={() => setCategory(c.id)}','onClick={() => {setCategory(c.id);setSubcat(\'\');setSpecies(\'\');setProcess(\'\')}}'))
