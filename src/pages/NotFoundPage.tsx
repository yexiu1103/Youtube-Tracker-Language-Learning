import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { EmptyState } from '../components/States';

export default function NotFoundPage() {
  return (
    <div className="px-4 pt-10">
      <EmptyState
        icon={Compass}
        title="Không tìm thấy trang"
        description="Đường dẫn không tồn tại hoặc đã bị thay đổi."
        action={
          <Link to="/" className="inline-block rounded-lg px-3 py-2.5 text-sm font-medium text-emerald-700 hover:bg-emerald-50">
            Về Thư viện
          </Link>
        }
      />
    </div>
  );
}
