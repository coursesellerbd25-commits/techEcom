INSERT INTO public.user_roles (user_id, role)
VALUES ('PASTE_ADMIN_USER_UID_HERE', 'admin')
ON CONFLICT (user_id, role) DO NOTHING;