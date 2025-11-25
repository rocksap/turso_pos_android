CREATE OR REPLACE FUNCTION delete_profile_by_email(p_email text)
RETURNS void
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql AS $$
BEGIN
  DELETE FROM profiles WHERE trim(lower(email)) = trim(lower(p_email));
END;
$$;

GRANT EXECUTE ON FUNCTION delete_profile_by_email(text) TO authenticated;

CREATE OR REPLACE FUNCTION delete_profile_by_id(p_id uuid)
RETURNS void
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql AS $$
BEGIN
  DELETE FROM profiles WHERE id = p_id;
END;
$$;

GRANT EXECUTE ON FUNCTION delete_profile_by_id(uuid) TO authenticated;