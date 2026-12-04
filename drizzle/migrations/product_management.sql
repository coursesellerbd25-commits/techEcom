
-- Allow authenticated users to manage products.
GRANT INSERT, UPDATE, DELETE
ON public.products TO authenticated;

-- Allow authenticated users to manage product images.
GRANT INSERT, UPDATE, DELETE
ON public.product_images TO authenticated;

-- Only admins can insert product images.
CREATE POLICY "admin insert product images"
ON public.product_images
FOR INSERT
TO authenticated
WITH CHECK (
  public.has_role(auth.uid(), 'admin')
);

-- Only admins can update product images.
CREATE POLICY "admin update product images"
ON public.product_images
FOR UPDATE
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin')
)
WITH CHECK (
  public.has_role(auth.uid(), 'admin')
);

-- Only admins can delete product images.
CREATE POLICY "admin delete product images"
ON public.product_images
FOR DELETE
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin')
);
