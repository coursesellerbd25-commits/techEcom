-- Allow authenticated users to perform category operations.
GRANT INSERT, UPDATE, DELETE
ON public.categories TO authenticated;

-- Existing "admin all" RLS policy restricts these operations to admins.