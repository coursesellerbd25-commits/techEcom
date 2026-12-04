-- Allow authenticated users to update products.
-- The existing products RLS policy still restricts this to admins.
GRANT UPDATE ON public.products TO authenticated;

-- Allow admins to read inventory history.
GRANT SELECT ON public.inventory_logs TO authenticated;

DROP POLICY IF EXISTS "admin read inventory logs"
ON public.inventory_logs;

CREATE POLICY "admin read inventory logs"
ON public.inventory_logs
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- Atomically update stock and create an inventory log.
CREATE OR REPLACE FUNCTION public.adjust_product_stock(
  p_product_id uuid,
  p_delta integer,
  p_reason text
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_new_stock integer;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Only admins can adjust inventory';
  END IF;

  IF p_delta = 0 THEN
    RAISE EXCEPTION 'Stock adjustment cannot be zero';
  END IF;

  IF p_reason IS NULL OR trim(p_reason) = '' THEN
    RAISE EXCEPTION 'Please provide a reason for the adjustment';
  END IF;

  UPDATE public.products
  SET
    stock_qty = stock_qty + p_delta,
    updated_at = now()
  WHERE id = p_product_id
    AND stock_qty + p_delta >= 0
  RETURNING stock_qty INTO v_new_stock;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Product not found or stock cannot be negative';
  END IF;

  INSERT INTO public.inventory_logs (
    product_id,
    delta,
    reason
  )
  VALUES (
    p_product_id,
    p_delta,
    trim(p_reason)
  );

  RETURN v_new_stock;
END;
$$;

REVOKE ALL ON FUNCTION public.adjust_product_stock(uuid, integer, text)
FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.adjust_product_stock(uuid, integer, text)
TO authenticated;