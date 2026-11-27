-- Only administrative roles should be able to create objects in the exposed schema.
revoke create on schema public from public, anon, authenticated;
