import {
  Activity,
  Cpu,
  Database,
  Download,
  FileText,
  Layers,
  Shield,
  Sparkles,
} from 'lucide-react';

interface IconByKeyProps {
  icon: string;
  className?: string;
}

export function IconByKey({ icon, className = 'h-4 w-4' }: IconByKeyProps) {
  switch (icon) {
    case 'download':
      return <Download className={className} />;
    case 'sparkles':
      return <Sparkles className={className} />;
    case 'layers':
      return <Layers className={className} />;
    case 'file-text':
      return <FileText className={className} />;
    case 'cpu':
      return <Cpu className={className} />;
    case 'activity':
      return <Activity className={className} />;
    case 'shield':
      return <Shield className={className} />;
    case 'database':
    default:
      return <Database className={className} />;
  }
}
