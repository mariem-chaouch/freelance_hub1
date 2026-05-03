import { Component } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { finalize, forkJoin, of, switchMap } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { ProductsService, PurchaseDto, StoreProductDto } from '../services/products.service';

const Filesystem = registerPlugin<any>('Filesystem');

@Component({
  selector: 'app-checkout',
  templateUrl: './checkout.page.html',
  styleUrls: ['./checkout.page.scss'],
  standalone: false,
})
export class CheckoutPage {
  product: StoreProductDto | null = null;
  purchase: PurchaseDto | null = null;
  isLoading = false;
  isPurchasing = false;
  isDownloading = false;
  errorMessage = '';
  successMessage = '';
  downloadMessage = '';
  currentUserRole = '';

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private productsService: ProductsService,
    private authService: AuthService,
  ) {}

  async ionViewWillEnter(): Promise<void> {
    await this.authService.init();
    this.currentUserRole = this.authService.currentUserSnapshot()?.role || '';
    this.loadCheckoutData();
  }

  get canPurchase(): boolean {
    return this.currentUserRole === 'client' && !!this.product && !this.purchase;
  }

  get canDownload(): boolean {
    return !!this.purchase?.id;
  }

  get purchasePlatformFee(): number {
    return this.purchase?.platformFeeAmount || 0;
  }

  get purchaseSellerNet(): number {
    return this.purchase?.sellerNetAmount || 0;
  }

  goBack(): void {
    void this.router.navigateByUrl('/store');
  }

  loadCheckoutData(): void {
    const productId = this.route.snapshot.paramMap.get('id') || '';
    if (!productId) {
      this.errorMessage = 'Produit introuvable.';
      return;
    }

    this.isLoading = true;
    this.errorMessage = '';
    this.successMessage = '';
    this.downloadMessage = '';

    this.productsService
      .getProduct(productId)
      .pipe(
        switchMap(({ project }) => {
          this.product = project;
          if (this.currentUserRole !== 'client') {
            return of({ purchases: [] as PurchaseDto[] });
          }
          return this.productsService.getMyPurchases();
        }),
        finalize(() => (this.isLoading = false)),
      )
      .subscribe({
        next: ({ purchases }) => {
          this.purchase = purchases.find((item) => item.productId === this.product?.id) || null;
        },
        error: (error) => {
          this.errorMessage = error?.error?.message || 'Impossible de charger cette page.';
          this.product = null;
          this.purchase = null;
        },
      });
  }

  confirmPurchase(): void {
    if (!this.product?.id || !this.canPurchase || this.isPurchasing) {
      return;
    }

    this.isPurchasing = true;
    this.errorMessage = '';
    this.successMessage = '';

    this.productsService
      .purchaseProduct(this.product.id)
      .pipe(finalize(() => (this.isPurchasing = false)))
      .subscribe({
        next: ({ purchase, product }) => {
          this.purchase = purchase;
          this.product = product;
          this.successMessage = 'Achat simule avec succes. Vous pouvez maintenant telecharger le produit.';
        },
        error: (error) => {
          this.errorMessage = error?.error?.message || "Impossible d'enregistrer l'achat.";
        },
      });
  }

  async downloadPurchase(): Promise<void> {
    if (!this.purchase?.id || !this.purchase.downloadUrl || this.isDownloading) {
      return;
    }

    this.isDownloading = true;
    this.downloadMessage = '';
    this.errorMessage = '';

    try {
      const token = await this.authService.getToken();
      const response = await fetch(this.purchase.downloadUrl, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });

      if (!response.ok) {
        throw new Error('download_failed');
      }

      const blob = await response.blob();
      const fileName = this.purchase.fileName || 'product-download.zip';

      if (Capacitor.isNativePlatform()) {
        const base64Data = await this.blobToBase64(blob);
        const result = await Filesystem.writeFile({
          path: `freelancehub/${fileName}`,
          data: base64Data,
          directory: 'DOCUMENTS',
          recursive: true,
        });
        this.downloadMessage = `Fichier enregistre${result?.uri ? ` : ${result.uri}` : '.'}`;
      } else {
        const objectUrl = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = objectUrl;
        anchor.download = fileName;
        anchor.click();
        URL.revokeObjectURL(objectUrl);
        this.downloadMessage = 'Telechargement lance dans le navigateur.';
      }
    } catch {
      this.errorMessage = 'Impossible de telecharger ce produit pour le moment.';
    } finally {
      this.isDownloading = false;
    }
  }

  private blobToBase64(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const value = typeof reader.result === 'string' ? reader.result : '';
        resolve(value.includes(',') ? value.split(',')[1] : value);
      };
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  }
}
